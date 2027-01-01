// TCVN / ISO Part Detail Drawings (Bản vẽ chi tiết) for the 2D Drawing tab
// Layer palette follows TCVN / LMS CAD convention:
//   Object outline: #e6edf3 | Centerline: #f85149 | Dimensions & GD&T: #3fb950 | Hatch: #d2a8ff

export interface DetailDrawingSheet {
  id: string;
  label: string;
  sheetNo: string;
  partName: string;
  material: string;
  scale: string;
  svg: () => string;
}

function gearDetailSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 560" style="width:100%;height:100%;display:block;background:#0b0e11">
  <!-- Khung bản vẽ TCVN -->
  <rect x="14" y="14" width="892" height="532" fill="none" stroke="#8b949e" stroke-width="1.6"/>
  <rect x="20" y="20" width="880" height="520" fill="none" stroke="#30363d" stroke-width="0.9"/>

  <!-- Hình chiếu chính (mặt trước bánh răng z4=63) -->
  <g transform="translate(225,265)">
    <!-- Đường tâm đỏ -->
    <line x1="-175" y1="0" x2="175" y2="0" stroke="#f85149" stroke-width="1" stroke-dasharray="14 4 2 4"/>
    <line x1="0" y1="-175" x2="0" y2="175" stroke="#f85149" stroke-width="1" stroke-dasharray="14 4 2 4"/>
    <!-- Vòng đỉnh (nét liền đậm) -->
    <circle r="142" fill="none" stroke="#e6edf3" stroke-width="2.2"/>
    <!-- Vòng chia (nét chấm gạch đỏ) -->
    <circle r="130" fill="none" stroke="#f85149" stroke-width="1.1" stroke-dasharray="10 4 2 4"/>
    <!-- Vòng đáy (nét liền mảnh) -->
    <circle r="118" fill="none" stroke="#8b949e" stroke-width="0.9"/>
    <!-- Lỗ giảm khối lượng / moay-ơ -->
    <circle r="92" fill="none" stroke="#e6edf3" stroke-width="1.4"/>
    <circle r="54" fill="none" stroke="#e6edf3" stroke-width="1.8"/>
    <!-- Lỗ trục Ø45H7 + rãnh then 14N9 -->
    <path d="M -9 -32 L -9 -41 L 9 -41 L 9 -32 A 33 33 0 1 1 -9 -32 Z" fill="none" stroke="#e6edf3" stroke-width="2.2"/>
    <!-- 6 lỗ giảm trọng trên đĩa -->
    <g stroke="#e6edf3" stroke-width="1.4" fill="none">
      <circle cx="73" cy="0" r="13"/><circle cx="-73" cy="0" r="13"/>
      <circle cx="36.5" cy="63.2" r="13"/><circle cx="-36.5" cy="63.2" r="13"/>
      <circle cx="36.5" cy="-63.2" r="13"/><circle cx="-36.5" cy="-63.2" r="13"/>
    </g>
    <!-- Kích thước xanh lá -->
    <g stroke="#3fb950" fill="#3fb950" font-family="ui-monospace,Consolas,monospace" font-size="11">
      <line x1="-142" y1="-156" x2="142" y2="-156" stroke-width="1"/>
      <line x1="-142" y1="0" x2="-142" y2="-162" stroke-width="0.8"/>
      <line x1="142" y1="0" x2="142" y2="-162" stroke-width="0.8"/>
      <text x="0" y="-161" text-anchor="middle">Øda = 167.4 h9</text>
      <line x1="-33" y1="158" x2="33" y2="158" stroke-width="1"/>
      <text x="0" y="172" text-anchor="middle">Ø45 H7 (+0.025 / 0) · Then 14N9</text>
    </g>
  </g>

  <!-- Mặt cắt A-A (hình chiếu cạnh cắt toàn phần) -->
  <g transform="translate(530,265)">
    <line x1="-85" y1="0" x2="85" y2="0" stroke="#f85149" stroke-width="1" stroke-dasharray="14 4 2 4"/>
    <!-- Vành răng trên/dưới + moay-ơ -->
    <path d="M -38 -142 H 38 V -92 H 22 V -54 H 42 V -33 H -42 V -54 H -22 V -92 H -38 Z" fill="rgba(210,168,255,0.12)" stroke="#e6edf3" stroke-width="2"/>
    <path d="M -38 142 H 38 V 92 H 22 V 54 H 42 V 33 H -42 V 54 H -22 V 92 H -38 Z" fill="rgba(210,168,255,0.12)" stroke="#e6edf3" stroke-width="2"/>
    <!-- Gạch mặt cắt 45° màu hồng tím -->
    <g stroke="#d2a8ff" stroke-width="0.9">
      <line x1="-34" y1="-138" x2="14" y2="-90"/><line x1="-18" y1="-138" x2="30" y2="-90"/>
      <line x1="-2" y1="-138" x2="36" y2="-100"/><line x1="-36" y1="-124" x2="-2" y2="-90"/>
      <line x1="-34" y1="138" x2="14" y2="90"/><line x1="-18" y1="138" x2="30" y2="90"/>
      <line x1="-2" y1="138" x2="36" y2="100"/><line x1="-36" y1="124" x2="-2" y2="90"/>
      <line x1="-38" y1="-48" x2="-18" y2="-33"/><line x1="-16" y1="-52" x2="8" y2="-33"/><line x1="8" y1="-52" x2="34" y2="-33"/>
      <line x1="-38" y1="48" x2="-18" y2="33"/><line x1="-16" y1="52" x2="8" y2="33"/><line x1="8" y1="52" x2="34" y2="33"/>
    </g>
    <!-- Vòng chia -->
    <line x1="-42" y1="-130" x2="42" y2="-130" stroke="#f85149" stroke-width="1" stroke-dasharray="8 3 2 3"/>
    <line x1="-42" y1="130" x2="42" y2="130" stroke="#f85149" stroke-width="1" stroke-dasharray="8 3 2 3"/>
    <!-- Kích thước bề rộng bw = 60 & moay-ơ lm = 68 -->
    <g stroke="#3fb950" fill="#3fb950" font-family="ui-monospace,Consolas,monospace" font-size="11">
      <line x1="-38" y1="-156" x2="38" y2="-156" stroke-width="1"/>
      <text x="0" y="-161" text-anchor="middle">bw = 60 ±0.1</text>
      <line x1="-42" y1="158" x2="42" y2="158" stroke-width="1"/>
      <text x="0" y="172" text-anchor="middle">lm = 68 · Ra 1.6 (lỗ &amp; mặt răng)</text>
      <!-- Ô dung sai hình học GD&T -->
      <rect x="52" y="-138" width="96" height="22" fill="#0b0e11" stroke="#3fb950" stroke-width="1"/>
      <text x="100" y="-123" text-anchor="middle">↗ | 0.02 | A</text>
    </g>
  </g>

  <!-- Bảng thông số chế tạo bánh răng (góc phải trên chuẩn TCVN) -->
  <g transform="translate(690,34)" font-family="ui-monospace,Consolas,monospace" font-size="11">
    <rect width="196" height="196" fill="#12161b" stroke="#8b949e" stroke-width="1.2"/>
    <text x="98" y="18" fill="#58a6ff" text-anchor="middle" font-weight="700">BẢNG THÔNG SỐ RĂNG</text>
    <line x1="0" y1="26" x2="196" y2="26" stroke="#30363d"/>
    <g fill="#e6edf3">
      <text x="10" y="44">Mô-đun pháp m_n</text><text x="186" y="44" text-anchor="end">2.5 mm</text>
      <text x="10" y="64">Số răng z₄</text><text x="186" y="64" text-anchor="end">63</text>
      <text x="10" y="84">Góc nghiêng β</text><text x="186" y="84" text-anchor="end">14°18' (Phải)</text>
      <text x="10" y="104">Góc ăn khớp α</text><text x="186" y="104" text-anchor="end">20°</text>
      <text x="10" y="124">Cấp chính xác</text><text x="186" y="124" text-anchor="end">7-B (TCVN 1067)</text>
      <text x="10" y="144">Đường kính chia d</text><text x="186" y="144" text-anchor="end">162.40 mm</text>
      <text x="10" y="164">Nhiệt luyện</text><text x="186" y="164" text-anchor="end">HRC 45–50</text>
      <text x="10" y="184">Vật liệu</text><text x="186" y="184" text-anchor="end">Thép 42CrMo4</text>
    </g>
  </g>

  <!-- Khung tên TCVN góc phải dưới -->
  <g transform="translate(620,458)" font-family="ui-monospace,Consolas,monospace" font-size="11">
    <rect width="280" height="82" fill="#12161b" stroke="#8b949e" stroke-width="1.3"/>
    <line x1="0" y1="28" x2="280" y2="28" stroke="#30363d"/>
    <line x1="0" y1="54" x2="280" y2="54" stroke="#30363d"/>
    <line x1="185" y1="28" x2="185" y2="82" stroke="#30363d"/>
    <text x="10" y="18" fill="#e6edf3" font-weight="700">BÁNH RĂNG BỊ DẪN CẤP CHẬM z₄=63</text>
    <text x="10" y="45" fill="#8b949e">Vật liệu: Thép 42CrMo4</text>
    <text x="195" y="45" fill="#3fb950">Tỉ lệ 1:1</text>
    <text x="10" y="72" fill="#8b949e">Bản vẽ chi tiết · TCVN 7284</text>
    <text x="195" y="72" fill="#58a6ff">Tờ 02/04</text>
  </g>
</svg>`;
}

function shaftDetailSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 560" style="width:100%;height:100%;display:block;background:#0b0e11">
  <rect x="14" y="14" width="892" height="532" fill="none" stroke="#8b949e" stroke-width="1.6"/>
  <rect x="20" y="20" width="880" height="520" fill="none" stroke="#30363d" stroke-width="0.9"/>

  <!-- Trục đầu ra (Trục III) -->
  <g transform="translate(80,250)">
    <line x1="-30" y1="0" x2="730" y2="0" stroke="#f85149" stroke-width="1.1" stroke-dasharray="16 4 2 4"/>
    <!-- Biên dạng trục bậc -->
    <path d="M 0 -24 L 8 -28 H 130 V -36 H 265 V -44 H 450 V -36 H 590 V -28 H 690 L 698 -24 V 24 L 690 28 H 590 V 36 H 450 V 44 H 265 V 36 H 130 V 28 H 8 L 0 24 Z" fill="rgba(88,166,255,0.06)" stroke="#e6edf3" stroke-width="2.2"/>
    <!-- Rãnh then đầu trục & rãnh then bánh răng -->
    <rect x="16" y="-11" width="96" height="22" rx="10" fill="none" stroke="#e6edf3" stroke-width="1.5"/>
    <rect x="285" y="-13" width="145" height="26" rx="12" fill="none" stroke="#e6edf3" stroke-width="1.5"/>
    <!-- Kích thước xanh lá -->
    <g stroke="#3fb950" fill="#3fb950" font-family="ui-monospace,Consolas,monospace" font-size="11">
      <line x1="0" y1="-92" x2="698" y2="-92" stroke-width="1"/>
      <text x="349" y="-98" text-anchor="middle">L = 348 ±0.2</text>
      <text x="68" y="-50" text-anchor="middle">Ø40 k6</text>
      <text x="197" y="-58" text-anchor="middle">Ø45 k6 (Ổ bi)</text>
      <text x="357" y="-66" text-anchor="middle">Ø50 k6 (BR z₄)</text>
      <text x="520" y="-58" text-anchor="middle">Ø45 k6 (Ổ bi)</text>
      <text x="644" y="-50" text-anchor="middle">Ø40 k6</text>
      <!-- GD&T -->
      <rect x="150" y="68" width="128" height="22" fill="#0b0e11" stroke="#3fb950"/>
      <text x="214" y="83" text-anchor="middle">↗ | 0.015 | A-B</text>
      <rect x="305" y="68" width="140" height="22" fill="#0b0e11" stroke="#3fb950"/>
      <text x="375" y="83" text-anchor="middle">◎ | Ø0.02 | A-B</text>
      <text x="349" y="118" text-anchor="middle">Cổ lắp ổ: Ra 1.25 · Vai trục R2.5 · Vát mép 2×45° · Tôi cải thiện HB 240–270</text>
    </g>
  </g>

  <g transform="translate(620,458)" font-family="ui-monospace,Consolas,monospace" font-size="11">
    <rect width="280" height="82" fill="#12161b" stroke="#8b949e" stroke-width="1.3"/>
    <line x1="0" y1="28" x2="280" y2="28" stroke="#30363d"/>
    <line x1="0" y1="54" x2="280" y2="54" stroke="#30363d"/>
    <line x1="185" y1="28" x2="185" y2="82" stroke="#30363d"/>
    <text x="10" y="18" fill="#e6edf3" font-weight="700">TRỤC ĐẦU RA (TRỤC III)</text>
    <text x="10" y="45" fill="#8b949e">Vật liệu: Thép C45 thường hóa</text>
    <text x="195" y="45" fill="#3fb950">Tỉ lệ 1:2</text>
    <text x="10" y="72" fill="#8b949e">Bản vẽ chi tiết · ISO 2768-mK</text>
    <text x="195" y="72" fill="#58a6ff">Tờ 03/04</text>
  </g>
</svg>`;
}

function housingDetailSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 560" style="width:100%;height:100%;display:block;background:#0b0e11">
  <rect x="14" y="14" width="892" height="532" fill="none" stroke="#8b949e" stroke-width="1.6"/>
  <rect x="20" y="20" width="880" height="520" fill="none" stroke="#30363d" stroke-width="0.9"/>

  <!-- Thân hộp dưới GX15-32 -->
  <g transform="translate(130,130)">
    <line x1="-20" y1="60" x2="660" y2="60" stroke="#f85149" stroke-width="1" stroke-dasharray="14 4 2 4"/>
    <line x1="160" y1="0" x2="160" y2="270" stroke="#f85149" stroke-width="1" stroke-dasharray="14 4 2 4"/>
    <line x1="480" y1="0" x2="480" y2="270" stroke="#f85149" stroke-width="1" stroke-dasharray="14 4 2 4"/>
    <!-- Mặt bích phân đôi & thân đúc -->
    <path d="M 0 60 H 640 V 82 H 602 V 230 H 632 V 256 H 8 V 230 H 38 V 82 H 0 Z" fill="rgba(210,168,255,0.08)" stroke="#e6edf3" stroke-width="2.2"/>
    <!-- Khoang dầu bên trong -->
    <path d="M 56 82 H 584 V 214 H 56 Z" fill="#0b0e11" stroke="#8b949e" stroke-width="1.2" stroke-dasharray="6 4"/>
    <!-- Hai bán trụ gối ổ Ø110H7 -->
    <path d="M 110 60 A 50 50 0 0 0 210 60" fill="#0b0e11" stroke="#e6edf3" stroke-width="2.2"/>
    <path d="M 430 60 A 50 50 0 0 0 530 60" fill="#0b0e11" stroke="#e6edf3" stroke-width="2.2"/>
    <!-- Nút tháo dầu M20×1.5 -->
    <rect x="302" y="230" width="36" height="26" fill="none" stroke="#d29922" stroke-width="1.6"/>
    <!-- Kích thước xanh lá -->
    <g stroke="#3fb950" fill="#3fb950" font-family="ui-monospace,Consolas,monospace" font-size="11">
      <line x1="0" y1="286" x2="640" y2="286" stroke-width="1"/>
      <text x="320" y="302" text-anchor="middle">L_bích = 588 mm · Chiều dày thành δ = 10 mm · Lỗ bu lông nền 4×Ø22</text>
      <text x="160" y="34" text-anchor="middle">Ø110 H7 (Ra 1.6)</text>
      <text x="480" y="34" text-anchor="middle">Ø110 H7 (Ra 1.6)</text>
      <rect x="245" y="18" width="150" height="22" fill="#0b0e11" stroke="#3fb950"/>
      <text x="320" y="33" text-anchor="middle">⏥ | 0.05 | Mặt bích</text>
      <text x="320" y="274" text-anchor="middle" fill="#d29922">Nút tháo dầu M20×1.5 · Đáy nghiêng 2°</text>
    </g>
  </g>

  <g transform="translate(620,458)" font-family="ui-monospace,Consolas,monospace" font-size="11">
    <rect width="280" height="82" fill="#12161b" stroke="#8b949e" stroke-width="1.3"/>
    <line x1="0" y1="28" x2="280" y2="28" stroke="#30363d"/>
    <line x1="0" y1="54" x2="280" y2="54" stroke="#30363d"/>
    <line x1="185" y1="28" x2="185" y2="82" stroke="#30363d"/>
    <text x="10" y="18" fill="#e6edf3" font-weight="700">THÂN DƯỚI VỎ HỘP GIẢM TỐC</text>
    <text x="10" y="45" fill="#8b949e">Vật liệu: Gang xám GX15-32</text>
    <text x="195" y="45" fill="#3fb950">Tỉ lệ 1:2</text>
    <text x="10" y="72" fill="#8b949e">Bản vẽ chi tiết · Ủ khử ứng suất</text>
    <text x="195" y="72" fill="#58a6ff">Tờ 04/04</text>
  </g>
</svg>`;
}

export const GEARBOX_DETAIL_SHEETS: readonly DetailDrawingSheet[] = [
  {
    id: "detail-gear-z4",
    label: "Chi tiết: Bánh răng z₄=63",
    sheetNo: "02/04",
    partName: "Bánh răng bị dẫn cấp chậm z4=63",
    material: "Thép 42CrMo4 (HRC 45–50)",
    scale: "1:1",
    svg: gearDetailSvg,
  },
  {
    id: "detail-shaft-3",
    label: "Chi tiết: Trục đầu ra III",
    sheetNo: "03/04",
    partName: "Trục đầu ra (Trục III)",
    material: "Thép C45 (HB 240–270)",
    scale: "1:2",
    svg: shaftDetailSvg,
  },
  {
    id: "detail-housing",
    label: "Chi tiết: Thân vỏ hộp",
    sheetNo: "04/04",
    partName: "Thân dưới vỏ hộp giảm tốc",
    material: "Gang xám GX15-32",
    scale: "1:2",
    svg: housingDetailSvg,
  },
];

function winchDrumDetailSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 560" style="width:100%;height:100%;display:block;background:#ffffff">
  <!-- Khung bản vẽ TCVN (Giấy vẽ kỹ thuật nền trắng) -->
  <rect x="14" y="14" width="892" height="532" fill="none" stroke="#111827" stroke-width="2.0"/>
  <rect x="20" y="20" width="880" height="520" fill="none" stroke="#111827" stroke-width="1.2"/>

  <!-- Hình cắt dọc bán phần (nửa trên cắt qua rãnh then, nửa dưới hình chiếu) -->
  <!-- Tỉ lệ vẽ: 2.6 px = 1 mm, gốc (x=0, y=0) tại tâm mặt trái tang -->
  <g transform="translate(88,262)">
    <!-- Đường tâm đỏ -->
    <line x1="-26" y1="0" x2="418" y2="0" stroke="#dc2626" stroke-width="1.1" stroke-dasharray="16 4 2 4"/>

    <!-- Nửa trên: Mặt cắt dọc (r = 70 -> 182px, r=50 -> 130px, r=43 -> 111.8px, r=22.5 -> 58.5px, r=10 -> 26px, rãnh then 12.8 -> 33.3px) -->
    <path d="M 0 -33.3 L 0 -172.9 A 9.1 9.1 0 0 1 18.2 -172.9 L 18.2 -137.8 A 7.8 7.8 0 0 0 26 -130 L 364 -130 A 7.8 7.8 0 0 0 371.8 -137.8 L 371.8 -172.9 A 9.1 9.1 0 0 1 390 -172.9 L 390 -26 L 312 -26 L 312 -58.5 L 364 -58.5 A 7.8 7.8 0 0 1 371.8 -66.3 L 371.8 -104 A 7.8 7.8 0 0 1 364 -111.8 L 26 -111.8 A 7.8 7.8 0 0 1 18.2 -104 L 18.2 -66.3 A 7.8 7.8 0 0 1 26 -58.5 L 78 -58.5 L 78 -33.3 Z"
          fill="rgba(15, 23, 42, 0.04)" stroke="#111827" stroke-width="2.0"/>

    <!-- Gạch mặt cắt 45° ANSI31 cho nửa trên -->
    <g stroke="#475569" stroke-width="0.9">
      <!-- Bích trái -->
      <line x1="2" y1="-168" x2="18" y2="-152"/><line x1="2" y1="-148" x2="18" y2="-132"/>
      <line x1="2" y1="-128" x2="18" y2="-112"/><line x1="2" y1="-108" x2="18" y2="-92"/>
      <line x1="2" y1="-88" x2="18" y2="-72"/><line x1="2" y1="-68" x2="18" y2="-52"/>
      <!-- Bích phải -->
      <line x1="372" y1="-168" x2="388" y2="-152"/><line x1="372" y1="-148" x2="388" y2="-132"/>
      <line x1="372" y1="-128" x2="388" y2="-112"/><line x1="372" y1="-108" x2="388" y2="-92"/>
      <line x1="372" y1="-88" x2="388" y2="-72"/><line x1="372" y1="-68" x2="388" y2="-52"/>
      <!-- Thân trụ tang (y = -111.8 .. -130) -->
      <line x1="32" y1="-130" x2="50" y2="-112"/><line x1="72" y1="-130" x2="90" y2="-112"/>
      <line x1="112" y1="-130" x2="130" y2="-112"/><line x1="152" y1="-130" x2="170" y2="-112"/>
      <line x1="192" y1="-130" x2="210" y2="-112"/><line x1="232" y1="-130" x2="250" y2="-112"/>
      <line x1="272" y1="-130" x2="290" y2="-112"/><line x1="312" y1="-130" x2="330" y2="-112"/>
      <line x1="350" y1="-130" x2="368" y2="-112"/>
      <!-- Moay-ơ trái -->
      <line x1="20" y1="-58" x2="45" y2="-33"/><line x1="42" y1="-58" x2="67" y2="-33"/>
      <line x1="62" y1="-58" x2="78" y2="-42"/><line x1="2" y1="-52" x2="21" y2="-33"/>
      <!-- Moay-ơ phải -->
      <line x1="312" y1="-44" x2="330" y2="-26"/><line x1="326" y1="-58" x2="358" y2="-26"/>
      <line x1="352" y1="-58" x2="384" y2="-26"/><line x1="376" y1="-50" x2="390" y2="-36"/>
    </g>

    <!-- Đường sinh lỗ Ø20 tại rãnh then trái -->
    <line x1="0" y1="-26" x2="78" y2="-26" stroke="#475569" stroke-width="1" stroke-dasharray="6 3"/>

    <!-- Nửa dưới: Hình chiếu ngoài -->
    <path d="M 0 0 L 0 172.9 A 9.1 9.1 0 0 0 18.2 172.9 L 18.2 137.8 A 7.8 7.8 0 0 1 26 130 L 364 130 A 7.8 7.8 0 0 1 371.8 137.8 L 371.8 172.9 A 9.1 9.1 0 0 0 390 172.9 L 390 0"
          fill="rgba(15, 23, 42, 0.02)" stroke="#111827" stroke-width="2.0"/>
    <!-- Nét khuất khoang trong & lỗ trục nửa dưới -->
    <g stroke="#475569" stroke-width="1" stroke-dasharray="7 4" fill="none">
      <line x1="18.2" y1="111.8" x2="371.8" y2="111.8"/>
      <line x1="18.2" y1="58.5" x2="78" y2="58.5"/>
      <line x1="78" y1="58.5" x2="78" y2="26"/>
      <line x1="312" y1="58.5" x2="371.8" y2="58.5"/>
      <line x1="312" y1="58.5" x2="312" y2="26"/>
      <line x1="0" y1="26" x2="390" y2="26"/>
    </g>

    <!-- Kích thước xanh ngọc kỹ thuật -->
    <g stroke="#047857" fill="#047857" font-family="ui-monospace,Consolas,monospace" font-size="11">
      <!-- Tổng dài L = 150 -->
      <line x1="0" y1="-210" x2="390" y2="-210" stroke-width="1"/>
      <line x1="0" y1="-175" x2="0" y2="-216" stroke-width="0.8"/>
      <line x1="390" y1="-175" x2="390" y2="-216" stroke-width="0.8"/>
      <text x="195" y="-216" text-anchor="middle" stroke="none">L = 150 ±0.2</text>

      <!-- Bích dày 7 & R3.5 -->
      <line x1="0" y1="-194" x2="18.2" y2="-194" stroke-width="0.9"/>
      <text x="9" y="-198" text-anchor="middle" stroke="none" font-size="10">7</text>
      <text x="48" y="-184" text-anchor="start" stroke="none" font-size="10">R3.5 (2×)</text>

      <!-- Đường kính bích Ø140 -->
      <line x1="-22" y1="-182" x2="-22" y2="182" stroke-width="0.9"/>
      <line x1="9" y1="-182" x2="-28" y2="-182" stroke-width="0.7"/>
      <line x1="9" y1="182" x2="-28" y2="182" stroke-width="0.7"/>
      <text x="-27" y="4" text-anchor="end" stroke="none" font-size="10.5">Ø140</text>

      <!-- Đường kính tang Ø100 & khoang Ø86 -->
      <line x1="195" y1="-130" x2="195" y2="130" stroke-width="0.8" stroke-dasharray="4 3"/>
      <text x="195" y="-138" text-anchor="middle" stroke="none">Ø100 h11 · Ra 3.2</text>
      <text x="195" y="-96" text-anchor="middle" stroke="none" font-size="10">Ø86 (khoang trong)</text>

      <!-- Moay-ơ Ø45 × 30 -->
      <line x1="0" y1="196" x2="78" y2="196" stroke-width="0.9"/>
      <text x="39" y="210" text-anchor="middle" stroke="none" font-size="10">30 (moay-ơ Ø45)</text>
      <line x1="312" y1="196" x2="390" y2="196" stroke-width="0.9"/>
      <text x="351" y="210" text-anchor="middle" stroke="none" font-size="10">30 (moay-ơ Ø45)</text>

      <!-- Lỗ Ø20H7 + độ nhám Ra 1.6 -->
      <line x1="255" y1="-26" x2="255" y2="26" stroke-width="0.9"/>
      <text x="249" y="-6" text-anchor="end" stroke="none" font-size="10.5">Ø20H7</text>
      <text x="249" y="10" text-anchor="end" stroke="none" font-size="9.5">Ra 1.6</text>

      <!-- Chú thích rãnh then trái -->
      <text x="39" y="-76" text-anchor="middle" stroke="none" font-size="9.5">Rãnh then</text>
      <text x="39" y="-64" text-anchor="middle" stroke="none" font-size="9.5">5×2.8 (d+t₂)</text>
    </g>
  </g>

  <!-- Hình chiếu cạnh (mặt bích Ø140 + lỗ trục + rãnh then) -->
  <g transform="translate(692,235)">
    <line x1="-175" y1="0" x2="175" y2="0" stroke="#dc2626" stroke-width="1" stroke-dasharray="14 4 2 4"/>
    <line x1="0" y1="-175" x2="0" y2="175" stroke="#dc2626" stroke-width="1" stroke-dasharray="14 4 2 4"/>
    <!-- Bích ngoài Ø140 (scale 1.05 -> r=147) -->
    <circle r="147" fill="none" stroke="#111827" stroke-width="2.0"/>
    <!-- Thân tang Ø100 (nét khuất) -->
    <circle r="105" fill="none" stroke="#475569" stroke-width="1" stroke-dasharray="6 4"/>
    <!-- Moay-ơ Ø45 -->
    <circle r="47.25" fill="none" stroke="#111827" stroke-width="1.2"/>
    <!-- Lỗ Ø20H7 + rãnh then 5×2.8 -->
    <path d="M -5.25 -20.3 L -5.25 -26.8 L 5.25 -26.8 L 5.25 -20.3 A 21 21 0 1 1 -5.25 -20.3 Z"
          fill="#ffffff" stroke="#111827" stroke-width="2.0"/>
    <g fill="#047857" font-family="ui-monospace,Consolas,monospace" font-size="10.5">
      <text x="0" y="-158" text-anchor="middle">HÌNH CHIẾU CẠNH (Ø140)</text>
      <text x="0" y="168" text-anchor="middle">Then 5×2.8 · Ø20H7 (+0.021 / 0)</text>
    </g>
  </g>

  <!-- Yêu cầu kỹ thuật góc trái dưới -->
  <g transform="translate(36,468)" font-family="ui-monospace,Consolas,monospace" font-size="10.5" fill="#334155">
    <text x="0" y="14" fill="#0f172a" font-weight="700">YÊU CẦU KỸ THUẬT:</text>
    <text x="0" y="32">1. Vật liệu: Thép C45 thường hóa, HB 180–210.</text>
    <text x="0" y="48">2. Cân bằng tĩnh sau gia công; không nứt, rỗ mặt bích.</text>
    <text x="0" y="64">3. Độ nhám: lỗ Ø20H7 đạt Ra 1.6; mặt tang Ø100 đạt Ra 3.2.</text>
  </g>

  <!-- Khung tên TCVN góc phải dưới -->
  <g transform="translate(612,458)" font-family="ui-monospace,Consolas,monospace" font-size="11">
    <rect width="288" height="82" fill="#f8fafc" stroke="#334155" stroke-width="1.3"/>
    <line x1="0" y1="28" x2="288" y2="28" stroke="#334155"/>
    <line x1="0" y1="54" x2="288" y2="54" stroke="#334155"/>
    <line x1="194" y1="28" x2="194" y2="82" stroke="#334155"/>
    <text x="10" y="18" fill="#0f172a" font-weight="700">TANG TỜI KÉO Ø140 / Ø100</text>
    <text x="10" y="45" fill="#334155">Vật liệu: Thép C45</text>
    <text x="204" y="45" fill="#047857" font-weight="700">Tỉ lệ 1:1</text>
    <text x="10" y="72" fill="#334155">Đề 3 ME2089 · TCVN 7284</text>
    <text x="204" y="72" fill="#1d4ed8" font-weight="700">Tờ 01/03</text>
  </g>
</svg>`;
}

function winchShaftDetailSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 560" style="width:100%;height:100%;display:block;background:#ffffff">
  <!-- Khung bản vẽ TCVN (Giấy vẽ kỹ thuật nền trắng) -->
  <rect x="14" y="14" width="892" height="532" fill="none" stroke="#111827" stroke-width="2.0"/>
  <rect x="20" y="20" width="880" height="520" fill="none" stroke="#111827" stroke-width="1.2"/>

  <!-- Trục tang tời bậc L = 234 (Tỉ lệ vẽ ngang: 2.7 px/mm, dọc: 3.1 px/mm) -->
  <!-- Các đoạn từ trái sang phải: 10(Ø17k6), 14(Ø24), 30(Ø20k6), 90(Ø16), 28(Ø20k6), 27(Ø17k6), 35(Ø15) -->
  <!-- x_px: 0, 27, 64.8, 145.8, 388.8, 464.4, 537.3, 631.8 -->
  <g transform="translate(62,250)">
    <line x1="-24" y1="0" x2="660" y2="0" stroke="#dc2626" stroke-width="1.1" stroke-dasharray="16 4 2 4"/>

    <!-- Biên dạng trục bậc -->
    <path d="M 0 -20.2 L 5.4 -26.4 L 27 -26.4 L 27 -37.2 L 64.8 -37.2 L 64.8 -31.0 L 145.8 -31.0 L 145.8 -24.8 L 388.8 -24.8 L 388.8 -31.0 L 464.4 -31.0 L 464.4 -26.4 L 537.3 -26.4 L 537.3 -23.3 L 626.4 -23.3 L 631.8 -17.1 L 631.8 17.1 L 626.4 23.3 L 537.3 23.3 L 537.3 26.4 L 464.4 26.4 L 464.4 31.0 L 388.8 31.0 L 388.8 24.8 L 145.8 24.8 L 145.8 31.0 L 64.8 31.0 L 64.8 37.2 L 27 37.2 L 27 26.4 L 5.4 26.4 L 0 20.2 Z"
          fill="rgba(15, 23, 42, 0.04)" stroke="#111827" stroke-width="2.0"/>

    <!-- Vai trục đứng -->
    <g stroke="#111827" stroke-width="1.2">
      <line x1="5.4" y1="-26.4" x2="5.4" y2="26.4"/>
      <line x1="27" y1="-26.4" x2="27" y2="26.4"/>
      <line x1="64.8" y1="-31" x2="64.8" y2="31"/>
      <line x1="145.8" y1="-24.8" x2="145.8" y2="24.8"/>
      <line x1="388.8" y1="-24.8" x2="388.8" y2="24.8"/>
      <line x1="464.4" y1="-26.4" x2="464.4" y2="26.4"/>
      <line x1="537.3" y1="-23.3" x2="537.3" y2="23.3"/>
      <line x1="626.4" y1="-23.3" x2="626.4" y2="23.3"/>
    </g>

    <!-- Rãnh then kín trái 5×20×3 (cách vai 4 -> x = 75.6 .. 129.6) -->
    <rect x="75.6" y="-8" width="54" height="16" rx="7.5" fill="#ffffff" stroke="#111827" stroke-width="1.5"/>
    <!-- Rãnh then hở phải 5×20×3 (x = 577.8 .. 631.8) -->
    <path d="M 631.8 -8 H 585.3 A 7.5 7.5 0 0 0 585.3 8 H 631.8" fill="#ffffff" stroke="#111827" stroke-width="1.5"/>

    <!-- Đường cắt mặt cắt A-A qua rãnh then trái -->
    <g stroke="#dc2626" stroke-width="1.3">
      <line x1="102.6" y1="-56" x2="102.6" y2="-34"/>
      <line x1="102.6" y1="34" x2="102.6" y2="56"/>
      <text x="102.6" y="-61" fill="#dc2626" stroke="none" text-anchor="middle" font-family="ui-monospace,Consolas,monospace" font-size="11" font-weight="700">A</text>
      <text x="102.6" y="70" fill="#dc2626" stroke="none" text-anchor="middle" font-family="ui-monospace,Consolas,monospace" font-size="11" font-weight="700">A</text>
    </g>

    <!-- Kích thước xanh ngọc kỹ thuật -->
    <g stroke="#047857" fill="#047857" font-family="ui-monospace,Consolas,monospace" font-size="10">
      <!-- Tổng chiều dài L = 234 -->
      <line x1="0" y1="-112" x2="631.8" y2="-112" stroke-width="1"/>
      <line x1="0" y1="-28" x2="0" y2="-118" stroke-width="0.7"/>
      <line x1="631.8" y1="-24" x2="631.8" y2="-118" stroke-width="0.7"/>
      <text x="316" y="-119" text-anchor="middle" stroke="none" font-size="11.5" font-weight="700">L = 234 ±0.2</text>

      <!-- Kích thước từng đoạn trên -->
      <text x="13.5" y="-82" text-anchor="middle" stroke="none">10</text>
      <text x="45.9" y="-82" text-anchor="middle" stroke="none">14</text>
      <text x="105.3" y="-82" text-anchor="middle" stroke="none">30</text>
      <text x="267.3" y="-82" text-anchor="middle" stroke="none">90</text>
      <text x="426.6" y="-82" text-anchor="middle" stroke="none">28</text>
      <text x="500.8" y="-82" text-anchor="middle" stroke="none">27</text>
      <text x="584.5" y="-82" text-anchor="middle" stroke="none">35</text>

      <!-- Đường kính từng bậc -->
      <text x="13.5" y="49" text-anchor="middle" stroke="none">Ø17k6</text>
      <text x="45.9" y="64" text-anchor="middle" stroke="none">Ø24</text>
      <text x="105.3" y="-39" text-anchor="middle" stroke="none">Ø20k6</text>
      <text x="267.3" y="44" text-anchor="middle" stroke="none">Ø16</text>
      <text x="426.6" y="-39" text-anchor="middle" stroke="none">Ø20k6</text>
      <text x="500.8" y="49" text-anchor="middle" stroke="none">Ø17k6</text>
      <text x="584.5" y="-34" text-anchor="middle" stroke="none">Ø15</text>

      <!-- Vát mép -->
      <text x="4" y="-44" text-anchor="start" stroke="none" font-size="9.5">2×45°</text>
      <text x="630" y="46" text-anchor="end" stroke="none" font-size="9.5">2×45°</text>

      <!-- Ô GD&T độ đảo hướng tâm -->
      <rect x="200" y="88" width="160" height="24" fill="#ffffff" stroke="#047857" stroke-width="1.1"/>
      <text x="280" y="104" text-anchor="middle" stroke="none" font-size="11">↗ | 0.015 | A-B</text>

      <!-- Chuẩn A & B trên cổ ổ bi Ø17k6 -->
      <rect x="5" y="76" width="18" height="18" fill="#ffffff" stroke="#047857" stroke-width="1"/>
      <text x="14" y="89" text-anchor="middle" stroke="none">A</text>
      <rect x="492" y="76" width="18" height="18" fill="#ffffff" stroke="#047857" stroke-width="1"/>
      <text x="501" y="89" text-anchor="middle" stroke="none">B</text>

      <!-- Chú thích rãnh then -->
      <text x="105" y="140" text-anchor="middle" stroke="none" font-size="10">Then 5×20×3 (kín, cách vai 4)</text>
      <text x="584" y="140" text-anchor="middle" stroke="none" font-size="10">Then 5×20×3 (hở ra mặt mút)</text>
    </g>
  </g>

  <!-- Mặt cắt A-A (bên phải) -->
  <g transform="translate(806,240)">
    <line x1="-68" y1="0" x2="68" y2="0" stroke="#dc2626" stroke-width="1" stroke-dasharray="12 3 2 3"/>
    <line x1="0" y1="-68" x2="0" y2="68" stroke="#dc2626" stroke-width="1" stroke-dasharray="12 3 2 3"/>
    <!-- Trục Ø20 (scale 4.6 -> r=46) có rãnh then 5×3 -->
    <path d="M -11.5 -44.5 L -11.5 -32.2 L 11.5 -32.2 L 11.5 -44.5 A 46 46 0 1 1 -11.5 -44.5 Z"
          fill="rgba(15, 23, 42, 0.04)" stroke="#111827" stroke-width="2.0"/>
    <g stroke="#475569" stroke-width="0.9">
      <line x1="-36" y1="-22" x2="20" y2="34"/>
      <line x1="-42" y1="-4" x2="4" y2="42"/>
      <line x1="-22" y1="-34" x2="34" y2="22"/>
      <line x1="4" y1="-34" x2="42" y2="4"/>
    </g>
    <g fill="#047857" font-family="ui-monospace,Consolas,monospace" font-size="10.5">
      <text x="0" y="-76" text-anchor="middle" font-weight="700">MẶT CẮT A-A</text>
      <text x="0" y="70" text-anchor="middle">Ø20k6 · b=5, t₁=3</text>
    </g>
  </g>

  <!-- Yêu cầu kỹ thuật -->
  <g transform="translate(36,468)" font-family="ui-monospace,Consolas,monospace" font-size="10.5" fill="#334155">
    <text x="0" y="14" fill="#0f172a" font-weight="700">YÊU CẦU KỸ THUẬT:</text>
    <text x="0" y="32">1. Vật liệu: Thép C45 tôi cải thiện, HB 240–270.</text>
    <text x="0" y="48">2. Cổ lắp ổ bi Ø17k6: Ra 1.25; cổ lắp tang Ø20k6: Ra 1.6.</text>
    <text x="0" y="64">3. Độ đảo hướng tâm tổng tại Ø20k6 ≤ 0.015 mm so với chuẩn A-B.</text>
  </g>

  <!-- Khung tên TCVN góc phải dưới -->
  <g transform="translate(612,458)" font-family="ui-monospace,Consolas,monospace" font-size="11">
    <rect width="288" height="82" fill="#f8fafc" stroke="#334155" stroke-width="1.3"/>
    <line x1="0" y1="28" x2="288" y2="28" stroke="#334155"/>
    <line x1="0" y1="54" x2="288" y2="54" stroke="#334155"/>
    <line x1="194" y1="28" x2="194" y2="82" stroke="#334155"/>
    <text x="10" y="18" fill="#0f172a" font-weight="700">TRỤC TANG TỜI L = 234</text>
    <text x="10" y="45" fill="#334155">Vật liệu: Thép C45</text>
    <text x="204" y="45" fill="#047857" font-weight="700">Tỉ lệ 1:1</text>
    <text x="10" y="72" fill="#334155">Đề 3 ME2089 · ISO 2768-mK</text>
    <text x="204" y="72" fill="#1d4ed8" font-weight="700">Tờ 02/03</text>
  </g>
</svg>`;
}

function winchHousingDetailSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 560" style="width:100%;height:100%;display:block;background:#ffffff">
  <!-- Khung bản vẽ TCVN (Giấy vẽ kỹ thuật nền trắng) -->
  <rect x="14" y="14" width="892" height="532" fill="none" stroke="#111827" stroke-width="2.0"/>
  <rect x="20" y="20" width="880" height="520" fill="none" stroke="#111827" stroke-width="1.2"/>

  <!-- Hình cắt chính THÂN CHỮ U (GX15-32): L=210, H=150, B=96, thành=20, đáy=20 -->
  <!-- Scale 2.2 px/mm, gốc (0,0) ở tâm trục mặt ngoài trái -->
  <g transform="translate(88,164)">
    <!-- Đường tâm trục & tâm lỗ đáy -->
    <line x1="-22" y1="0" x2="492" y2="0" stroke="#dc2626" stroke-width="1.1" stroke-dasharray="16 4 2 4"/>
    <line x1="231" y1="194" x2="231" y2="270" stroke="#dc2626" stroke-width="1.1" stroke-dasharray="14 4 2 4"/>

    <!-- Thành trái trên (lỗ ren M5 ở y = -25 -> -55px) -->
    <path d="M 0 -77 H 44 V -59.6 H 30.8 V -60.5 H 0 Z" fill="rgba(15, 23, 42, 0.04)" stroke="#111827" stroke-width="2.0"/>
    <path d="M 0 -49.5 H 30.8 V -50.4 H 44 V -38.5 H 0 Z" fill="rgba(15, 23, 42, 0.04)" stroke="#111827" stroke-width="2.0"/>

    <!-- Thành trái dưới + nửa trái đáy -->
    <path d="M 0 38.5 H 44 V 49.5 H 30.8 V 50.4 H 0 Z" fill="rgba(15, 23, 42, 0.04)" stroke="#111827" stroke-width="2.0"/>
    <path d="M 0 60.5 H 30.8 V 59.6 H 44 V 209 H 215.6 V 253 H 0 Z" fill="rgba(15, 23, 42, 0.04)" stroke="#111827" stroke-width="2.0"/>

    <!-- Thành phải trên -->
    <path d="M 418 -77 H 462 V -31.9 H 451 V -38.5 H 418 Z" fill="rgba(15, 23, 42, 0.04)" stroke="#111827" stroke-width="2.0"/>

    <!-- Thành phải dưới + nửa phải đáy -->
    <path d="M 246.4 253 V 209 H 418 V 38.5 H 451 V 31.9 H 462 V 253 Z" fill="rgba(15, 23, 42, 0.04)" stroke="#111827" stroke-width="2.0"/>

    <!-- Đường sinh lỗ Ø14 đáy & lỗ Ø35H7 / vai Ø29 -->
    <g stroke="#111827" stroke-width="1.2">
      <line x1="215.6" y1="209" x2="246.4" y2="209"/>
      <line x1="215.6" y1="253" x2="246.4" y2="253"/>
      <line x1="0" y1="-38.5" x2="0" y2="38.5"/>
      <line x1="44" y1="-38.5" x2="44" y2="38.5"/>
      <line x1="418" y1="-38.5" x2="418" y2="38.5"/>
      <line x1="462" y1="-31.9" x2="462" y2="31.9"/>
    </g>

    <!-- Gạch mặt cắt gang 45° ANSI31 -->
    <g stroke="#475569" stroke-width="0.9">
      <line x1="4" y1="78" x2="42" y2="116"/><line x1="4" y1="114" x2="42" y2="152"/>
      <line x1="4" y1="150" x2="42" y2="188"/><line x1="4" y1="186" x2="70" y2="252"/>
      <line x1="60" y1="210" x2="104" y2="252"/><line x1="110" y1="210" x2="154" y2="252"/>
      <line x1="160" y1="210" x2="204" y2="252"/>
      <line x1="256" y1="210" x2="300" y2="252"/><line x1="306" y1="210" x2="350" y2="252"/>
      <line x1="356" y1="210" x2="400" y2="252"/><line x1="418" y1="186" x2="460" y2="228"/>
      <line x1="418" y1="142" x2="460" y2="184"/><line x1="418" y1="98" x2="460" y2="140"/>
      <line x1="418" y1="54" x2="460" y2="96"/>
    </g>

    <!-- Kích thước xanh ngọc kỹ thuật -->
    <g stroke="#047857" fill="#047857" font-family="ui-monospace,Consolas,monospace" font-size="10.5">
      <line x1="0" y1="-102" x2="462" y2="-102" stroke-width="1"/>
      <text x="231" y="-108" text-anchor="middle" stroke="none" font-weight="700">210 ±0.3 (rộng 96)</text>

      <line x1="0" y1="-88" x2="44" y2="-88" stroke-width="0.9"/>
      <text x="22" y="-92" text-anchor="middle" stroke="none" font-size="9.5">20</text>
      <line x1="418" y1="-88" x2="462" y2="-88" stroke-width="0.9"/>
      <text x="440" y="-92" text-anchor="middle" stroke="none" font-size="9.5">20</text>

      <line x1="482" y1="-77" x2="482" y2="253" stroke-width="1"/>
      <text x="488" y="92" text-anchor="start" stroke="none">150</text>
      <text x="488" y="236" text-anchor="start" stroke="none" font-size="9.5">đáy 20</text>

      <text x="231" y="274" text-anchor="middle" stroke="none">Lỗ Ø14 (bắt nền)</text>
      <text x="72" y="-20" text-anchor="start" stroke="none">Ø35H7 (Ra 1.6)</text>
      <text x="394" y="-20" text-anchor="end" stroke="none">Ø35H7 / vai Ø29</text>
      <text x="72" y="-56" text-anchor="start" stroke="none" font-size="9.5">4× M5 trên PCD Ø50</text>
    </g>
  </g>

  <!-- NẮP CHẶN Ổ (GX15-32): Mặt bích Ø70×5, gờ định vị Ø35×6, khe hở lắp 1 mm -->
  <g transform="translate(724,205)">
    <line x1="-58" y1="0" x2="72" y2="0" stroke="#dc2626" stroke-width="1" stroke-dasharray="14 4 2 4"/>
    <!-- Vành ngoài bích Ø70 × 5 (scale 2.8 -> r=98, thick=14, spigot=16.8, r_spigot=49) -->
    <path d="M -28 -98 H -14 V -78.4 H -28 Z" fill="rgba(15, 23, 42, 0.04)" stroke="#111827" stroke-width="2.0"/>
    <path d="M -28 98 H -14 V 78.4 H -28 Z" fill="rgba(15, 23, 42, 0.04)" stroke="#111827" stroke-width="2.0"/>
    <!-- Phần lõi có gờ Ø35×6 và hốc trong -->
    <path d="M -28 -61.6 H -14 V -49 H 2.8 V -40.6 H -5.6 A 8.4 8.4 0 0 0 -14 -32.2 V 32.2 A 8.4 8.4 0 0 0 -5.6 40.6 H 2.8 V 49 H -14 V 61.6 H -28 Z"
          fill="rgba(15, 23, 42, 0.04)" stroke="#111827" stroke-width="2.0"/>
    <!-- Đường nét khuất 1 mm khe hở với thân -->
    <line x1="-11.2" y1="-108" x2="-11.2" y2="108" stroke="#b45309" stroke-width="1.2" stroke-dasharray="5 3"/>

    <g fill="#047857" font-family="ui-monospace,Consolas,monospace" font-size="10">
      <text x="-12" y="-122" text-anchor="middle" font-size="11" font-weight="700">NẮP CHẶN Ổ (GX15-32)</text>
      <text x="-12" y="122" text-anchor="middle">Bích Ø70 × 5 · Gờ Ø35 × 6</text>
      <text x="16" y="-82" text-anchor="start" fill="#b45309">Khe hở lắp 1 mm</text>
      <text x="16" y="70" text-anchor="start">4× Ø5.5 trên PCD Ø50</text>
    </g>
  </g>

  <!-- Yêu cầu kỹ thuật -->
  <g transform="translate(36,468)" font-family="ui-monospace,Consolas,monospace" font-size="10.5" fill="#334155">
    <text x="0" y="14" fill="#0f172a" font-weight="700">YÊU CẦU KỸ THUẬT:</text>
    <text x="0" y="32">1. Vật liệu: Gang xám GX15-32, ủ khử ứng suất đúc.</text>
    <text x="0" y="48">2. Lỗ gối ổ Ø35H7 gia công đồng tâm hai thành (sai lệch ≤ 0.02 mm).</text>
    <text x="0" y="64">3. Mặt đáy phẳng, vuông góc mặt lắp nắp chặn ổ; không ba via.</text>
  </g>

  <!-- Khung tên TCVN góc phải dưới -->
  <g transform="translate(612,458)" font-family="ui-monospace,Consolas,monospace" font-size="11">
    <rect width="288" height="82" fill="#f8fafc" stroke="#334155" stroke-width="1.3"/>
    <line x1="0" y1="28" x2="288" y2="28" stroke="#334155"/>
    <line x1="0" y1="54" x2="288" y2="54" stroke="#334155"/>
    <line x1="194" y1="28" x2="194" y2="82" stroke="#334155"/>
    <text x="10" y="18" fill="#0f172a" font-weight="700">THÂN &amp; NẮP CHẶN Ổ</text>
    <text x="10" y="45" fill="#334155">Vật liệu: Gang xám GX15-32</text>
    <text x="204" y="45" fill="#047857" font-weight="700">Tỉ lệ 1:1</text>
    <text x="10" y="72" fill="#334155">Đề 3 ME2089 · TCVN 7284</text>
    <text x="204" y="72" fill="#1d4ed8" font-weight="700">Tờ 03/03</text>
  </g>
</svg>`;
}

export const WINCH_DETAIL_SHEETS: readonly DetailDrawingSheet[] = [
  {
    id: "winch-detail-drum",
    label: "Sheet 01 · Tang tời kéo Ø140/Ø100 (A3)",
    sheetNo: "01",
    partName: "Tang tời kéo (C45)",
    material: "Thép C45",
    scale: "1:1",
    svg: winchDrumDetailSvg,
  },
  {
    id: "winch-detail-shaft",
    label: "Sheet 02 · Trục tang tời L=234 (A3)",
    sheetNo: "02",
    partName: "Trục tang tời (C45)",
    material: "Thép C45",
    scale: "1:1",
    svg: winchShaftDetailSvg,
  },
  {
    id: "winch-detail-housing",
    label: "Sheet 03 · Thân & Nắp chặn ổ (A3)",
    sheetNo: "03",
    partName: "Thân & Nắp chặn ổ (GX15-32)",
    material: "Gang xám GX15-32",
    scale: "1:1",
    svg: winchHousingDetailSvg,
  },
];
