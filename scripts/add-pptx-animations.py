#!/usr/bin/env python3
"""為匯出的可編輯 PPTX 補上原生 PowerPoint 淡入轉場與「按一下逐塊出現（On-Click Fade）」動畫（標準 OOXML）。"""

import os
import shutil
import sys
import tempfile
import zipfile
import xml.etree.ElementTree as ET

P_NS = "http://schemas.openxmlformats.org/presentationml/2006/main"
A_NS = "http://schemas.openxmlformats.org/drawingml/2006/main"
R_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"

ET.register_namespace("p", P_NS)
ET.register_namespace("a", A_NS)
ET.register_namespace("r", R_NS)

# 封面 (1) 與單句總結頁 (11) 直接全顯示，不需額外點擊
SKIP_CLICK_SLIDES = {1, 11}
# 上方標題區 Y 門檻（16:9 畫布高度約 6,858,000 EMU，前 ~28% 保持常駐）
HEADER_Y_THRESHOLD = 1950000


def qn(ns: str, tag: str) -> str:
    return f"{{{ns}}}{tag}"


def get_box_xy(el: ET.Element) -> tuple[int, int, int, int]:
    off = el.find(f".//{qn(A_NS, 'off')}")
    ext = el.find(f".//{qn(A_NS, 'ext')}")
    x = int(off.attrib.get("x", "0") or "0") if off is not None else 0
    y = int(off.attrib.get("y", "0") or "0") if off is not None else 0
    cx = int(ext.attrib.get("cx", "0") or "0") if ext is not None else 0
    cy = int(ext.attrib.get("cy", "0") or "0") if ext is not None else 0
    return x, y, cx, cy


def collect_click_groups(slide_root: ET.Element) -> list[list[str]]:
    """將主體區（標題以下）的文字框依空間位置聚成 2~5 個「按一下出現」群組，不拆太碎。"""
    sp_tree = slide_root.find(f".//{qn(P_NS, 'spTree')}")
    if sp_tree is None:
        return []

    items: list[tuple[int, int, str]] = []
    for child in list(sp_tree):
        if child.tag != qn(P_NS, "sp"):
            continue
        c_nv_pr = child.find(f".//{qn(P_NS, 'cNvPr')}")
        tx_body = child.find(qn(P_NS, "txBody"))
        if c_nv_pr is None or tx_body is None:
            continue
        spid = c_nv_pr.attrib.get("id")
        if not spid or spid == "1":
            continue
        texts = "".join(t.text or "" for t in tx_body.iter(qn(A_NS, "t"))).strip()
        if not texts:
            continue
        x, y, cx, cy = get_box_xy(child)
        # 標題區與最底部細頁腳常駐不隱藏
        if y < HEADER_Y_THRESHOLD or y > 6350000:
            continue
        items.append((x, y, spid))

    if len(items) < 2:
        return []

    # 偵測偏向「左右分欄卡片」或「上下分列清單」
    xs = [i[0] for i in items]
    ys = [i[1] for i in items]
    x_span = max(xs) - min(xs)
    y_span = max(ys) - min(ys)

    groups: list[list[str]] = []
    if x_span > y_span * 1.15:
        # 水平卡片排列（例如 3 欄或 4 欄卡片）：按 X 座標分群
        items.sort(key=lambda t: (t[0], t[1]))
        bucket_gap = max(1200000, x_span // 5)
        cur_x = items[0][0]
        cur_grp = [items[0][2]]
        for x, y, spid in items[1:]:
            if x - cur_x > bucket_gap:
                groups.append(cur_grp)
                cur_grp = [spid]
                cur_x = x
            else:
                cur_grp.append(spid)
        groups.append(cur_grp)
    else:
        # 垂直條列或 2x2 象限：按 Y 分列（超過 5 列則合併成最多 4 組）
        items.sort(key=lambda t: (t[1], t[0]))
        bucket_gap = max(550000, y_span // 5)
        cur_y = items[0][1]
        cur_grp = [items[0][2]]
        for x, y, spid in items[1:]:
            if y - cur_y > bucket_gap:
                groups.append(cur_grp)
                cur_grp = [spid]
                cur_y = y
            else:
                cur_grp.append(spid)
        groups.append(cur_grp)

    # 控制每頁最多 5 下點擊，避免上台按到手痠
    while len(groups) > 5:
        groups[-2].extend(groups[-1])
        groups.pop()

    return [g for g in groups if g]


def build_onclick_timing(groups: list[list[str]]) -> ET.Element:
    """建立標準 OOXML <p:timing>：每組第一個元素為 clickEffect，同組其餘元素為 withEffect 同步淡入。"""
    next_id = [1]

    def alloc() -> str:
        val = str(next_id[0])
        next_id[0] += 1
        return val

    timing = ET.Element(qn(P_NS, "timing"))
    tn_lst = ET.SubElement(timing, qn(P_NS, "tnLst"))
    root_par = ET.SubElement(tn_lst, qn(P_NS, "par"))
    root_ctn = ET.SubElement(root_par, qn(P_NS, "cTn"), {"id": alloc(), "dur": "indefinite", "restart": "never", "nodeType": "tmRoot"})
    root_child = ET.SubElement(root_ctn, qn(P_NS, "childTnLst"))

    seq = ET.SubElement(root_child, qn(P_NS, "seq"), {"concurrent": "1", "nextAc": "seek"})
    seq_ctn = ET.SubElement(seq, qn(P_NS, "cTn"), {"id": alloc(), "dur": "indefinite", "nodeType": "mainSeq"})
    seq_child = ET.SubElement(seq_ctn, qn(P_NS, "childTnLst"))

    for grp in groups:
        click_par = ET.SubElement(seq_child, qn(P_NS, "par"))
        click_ctn = ET.SubElement(click_par, qn(P_NS, "cTn"), {"id": alloc(), "fill": "hold"})
        click_st = ET.SubElement(click_ctn, qn(P_NS, "stCondLst"))
        ET.SubElement(click_st, qn(P_NS, "cond"), {"delay": "indefinite"})
        click_child = ET.SubElement(click_ctn, qn(P_NS, "childTnLst"))

        group_par = ET.SubElement(click_child, qn(P_NS, "par"))
        group_ctn = ET.SubElement(group_par, qn(P_NS, "cTn"), {"id": alloc(), "fill": "hold"})
        group_st = ET.SubElement(group_ctn, qn(P_NS, "stCondLst"))
        ET.SubElement(group_st, qn(P_NS, "cond"), {"delay": "0"})
        group_child = ET.SubElement(group_ctn, qn(P_NS, "childTnLst"))

        for idx, spid in enumerate(grp):
            eff_par = ET.SubElement(group_child, qn(P_NS, "par"))
            eff_ctn = ET.SubElement(
                eff_par,
                qn(P_NS, "cTn"),
                {
                    "id": alloc(),
                    "presetID": "10",
                    "presetClass": "entr",
                    "presetSubtype": "0",
                    "fill": "hold",
                    "nodeType": "clickEffect" if idx == 0 else "withEffect",
                },
            )
            eff_st = ET.SubElement(eff_ctn, qn(P_NS, "stCondLst"))
            ET.SubElement(eff_st, qn(P_NS, "cond"), {"delay": "0"})
            eff_child = ET.SubElement(eff_ctn, qn(P_NS, "childTnLst"))

            set_el = ET.SubElement(eff_child, qn(P_NS, "set"))
            c_bhvr1 = ET.SubElement(set_el, qn(P_NS, "cBhvr"))
            c_tn1 = ET.SubElement(c_bhvr1, qn(P_NS, "cTn"), {"id": alloc(), "dur": "1", "fill": "hold"})
            st1 = ET.SubElement(c_tn1, qn(P_NS, "stCondLst"))
            ET.SubElement(st1, qn(P_NS, "cond"), {"delay": "0"})
            tgt1 = ET.SubElement(c_bhvr1, qn(P_NS, "tgtEl"))
            ET.SubElement(tgt1, qn(P_NS, "spTgt"), {"spid": spid})
            attr1 = ET.SubElement(c_bhvr1, qn(P_NS, "attrNameLst"))
            ET.SubElement(attr1, qn(P_NS, "attrName")).text = "style.visibility"
            to_el = ET.SubElement(set_el, qn(P_NS, "to"))
            ET.SubElement(to_el, qn(P_NS, "strVal"), {"val": "visible"})

            anim_eff = ET.SubElement(eff_child, qn(P_NS, "animEffect"), {"transition": "in", "filter": "fade"})
            c_bhvr2 = ET.SubElement(anim_eff, qn(P_NS, "cBhvr"))
            ET.SubElement(c_bhvr2, qn(P_NS, "cTn"), {"id": alloc(), "dur": "300"})
            tgt2 = ET.SubElement(c_bhvr2, qn(P_NS, "tgtEl"))
            ET.SubElement(tgt2, qn(P_NS, "spTgt"), {"spid": spid})

    prev_lst = ET.SubElement(seq, qn(P_NS, "prevCondLst"))
    p_cond = ET.SubElement(prev_lst, qn(P_NS, "cond"), {"evt": "onPrev", "delay": "0"})
    ET.SubElement(ET.SubElement(p_cond, qn(P_NS, "tgtEl")), qn(P_NS, "sldTgt"))

    next_lst = ET.SubElement(seq, qn(P_NS, "nextCondLst"))
    n_cond = ET.SubElement(next_lst, qn(P_NS, "cond"), {"evt": "onNext", "delay": "0"})
    ET.SubElement(ET.SubElement(n_cond, qn(P_NS, "tgtEl")), qn(P_NS, "sldTgt"))

    return timing


def process_pptx(src_path: str, out_path: str) -> tuple[int, int, int]:
    slide_count = 0
    total_clicks = 0
    animated_objs = 0
    tmp_dir = tempfile.mkdtemp(prefix="pptx_anim_")
    try:
        with zipfile.ZipFile(src_path, "r") as zin:
            zin.extractall(tmp_dir)

        slides_dir = os.path.join(tmp_dir, "ppt", "slides")
        slide_files = sorted(
            [f for f in os.listdir(slides_dir) if f.startswith("slide") and f.endswith(".xml")],
            key=lambda name: int(name.replace("slide", "").replace(".xml", "")),
        )

        for fname in slide_files:
            slide_num = int(fname.replace("slide", "").replace(".xml", ""))
            fpath = os.path.join(slides_dir, fname)
            tree = ET.parse(fpath)
            root = tree.getroot()
            slide_count += 1

            for old_tag in (qn(P_NS, "transition"), qn(P_NS, "timing")):
                old = root.find(old_tag)
                if old is not None:
                    root.remove(old)

            transition = ET.Element(qn(P_NS, "transition"), {"spd": "med"})
            ET.SubElement(transition, qn(P_NS, "fade"))

            ext_lst = root.find(qn(P_NS, "extLst"))
            insert_idx = list(root).index(ext_lst) if ext_lst is not None else len(list(root))
            root.insert(insert_idx, transition)

            if slide_num not in SKIP_CLICK_SLIDES:
                groups = collect_click_groups(root)
                if groups:
                    timing = build_onclick_timing(groups)
                    root.insert(insert_idx + 1, timing)
                    total_clicks += len(groups)
                    animated_objs += sum(len(g) for g in groups)

            tree.write(fpath, encoding="UTF-8", xml_declaration=True)

        os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
        with zipfile.ZipFile(out_path, "w", zipfile.ZIP_DEFLATED) as zout:
            for base, _, files in os.walk(tmp_dir):
                for file in files:
                    full = os.path.join(base, file)
                    rel = os.path.relpath(full, tmp_dir)
                    zout.write(full, rel)
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)

    return slide_count, total_clicks, animated_objs


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python3 scripts/add-pptx-animations.py <input.pptx> [output.pptx]", file=sys.stderr)
        sys.exit(2)
    src = sys.argv[1]
    dst = sys.argv[2] if len(sys.argv) >= 3 else src
    slides, clicks, objs = process_pptx(src, dst)
    print(f"On-Click Animated PPTX written: {dst} ({slides} slides, {clicks} click groups, {objs} animated objects)")
