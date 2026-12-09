import React, { useMemo, useState } from "react";

/**
 * BẢNG TÍNH GIÁ NHẬP -> GIÁ BÁN
 * Chuyển đổi từ workbook: "BẢNG 2 - BẢNG TÍNH GIÁ NHẬP TỪ NCC - ra GIÁ BÁN Hàng Xá.xlsx"
 * Đơn vị:
 * - Giá mua/bán: VND/kg
 * - Khối lượng: kg
 * - Giá trị tổng: triệu VND, trừ khi ghi rõ USD
 *
 * Lưu ý: số liệu ban đầu được lấy từ file Excel; có thể chỉnh sửa trực tiếp trên giao diện.
 */

const INITIAL_SUPPLIERS = [
  {
    "id": 9,
    "market": "Busan",
    "product": "Dried mango",
    "supplier": "CLAG",
    "description": "Loại A 7/3",
    "date": "20260911",
    "quantity": 15000,
    "purchasePrice": 88000
  },
  {
    "id": 10,
    "market": "",
    "product": "Dried mango",
    "supplier": "CLAG",
    "description": "Loại 3",
    "date": "",
    "quantity": 10000,
    "purchasePrice": 87000
  },
  {
    "id": 11,
    "market": "",
    "product": "Dried mango",
    "supplier": "CLAG",
    "description": "Loại 3 (rểu)",
    "date": "",
    "quantity": 10000,
    "purchasePrice": 75000
  },
  {
    "id": 12,
    "market": "",
    "product": "Dried mango, NO SUGAR",
    "supplier": "CLAG",
    "description": "Xoài không đường",
    "date": "",
    "quantity": 10000,
    "purchasePrice": 140000
  },
  {
    "id": 14,
    "market": "",
    "product": "Dried mango",
    "supplier": "ATHG",
    "description": "Loại A 7/3",
    "date": "",
    "quantity": 10000,
    "purchasePrice": 105000
  },
  {
    "id": 15,
    "market": "Turkey",
    "product": "Dried passion fruit",
    "supplier": "ATHG",
    "description": "",
    "date": "20260817",
    "quantity": 10000,
    "purchasePrice": 130000
  },
  {
    "id": 17,
    "market": "",
    "product": "Dried mango",
    "supplier": "MTAG",
    "description": "loại A sáng màu",
    "date": "",
    "quantity": 10000,
    "purchasePrice": 96000
  },
  {
    "id": 18,
    "market": "",
    "product": "Dried mango",
    "supplier": "MTAG",
    "description": "loại A sáng màu",
    "date": "",
    "quantity": 10000,
    "purchasePrice": 96000
  },
  {
    "id": 19,
    "market": "",
    "product": "Dried mango",
    "supplier": "",
    "description": "",
    "date": "",
    "quantity": 0,
    "purchasePrice": 0
  },
  {
    "id": 20,
    "market": "",
    "product": "Dried mango",
    "supplier": "AraDT",
    "description": "Loại A 7/3",
    "date": "",
    "quantity": 10000,
    "purchasePrice": 85000
  },
  {
    "id": 21,
    "market": "",
    "product": "Dried mango",
    "supplier": "Goodfarm",
    "description": "Miếng vừa",
    "date": "20260704",
    "quantity": 10000,
    "purchasePrice": 95000
  },
  {
    "id": 22,
    "market": "",
    "product": "Dried mango",
    "supplier": "",
    "description": "",
    "date": "",
    "quantity": 0,
    "purchasePrice": 0
  },
  {
    "id": 23,
    "market": "",
    "product": "Dried guava (pink)",
    "supplier": "Vietin",
    "description": "Hồng",
    "date": "",
    "quantity": 10000,
    "purchasePrice": 165000
  },
  {
    "id": 24,
    "market": "",
    "product": "Dried banana",
    "supplier": "Vietin",
    "description": "",
    "date": "",
    "quantity": 10000,
    "purchasePrice": 90000
  },
  {
    "id": 25,
    "market": "Maxidi",
    "product": "Dried banana Premium",
    "supplier": "Berry Land",
    "description": "Laba variety, Loại 1, L>= 7cm là 9k/kg chưa Vat và chưa vận chuyển, ",
    "date": "",
    "quantity": 500,
    "purchasePrice": 90000
  },
  {
    "id": 26,
    "market": "",
    "product": "Dried banana",
    "supplier": "Berry Land",
    "description": "Laba variety, Loại 2, L 4cm-7cm là 65k/kg ạ",
    "date": "",
    "quantity": 10000,
    "purchasePrice": 65000
  },
  {
    "id": 27,
    "market": "",
    "product": "Dried banana",
    "supplier": "ĐNai",
    "description": "Chuối bom",
    "date": "",
    "quantity": 10000,
    "purchasePrice": 53000
  },
  {
    "id": 28,
    "market": "",
    "product": "Dried banana",
    "supplier": "ĐLạt",
    "description": "Chuối laba",
    "date": "",
    "quantity": 10000,
    "purchasePrice": 165000
  },
  {
    "id": 32,
    "market": "maxidi",
    "product": "Dried dragon fruit, white",
    "supplier": "BT - white type",
    "description": "",
    "date": "",
    "quantity": 375,
    "purchasePrice": 175000
  },
  {
    "id": 33,
    "market": "maxidi",
    "product": "Dried dragon fruit, red",
    "supplier": "BT - Red type",
    "description": "",
    "date": "",
    "quantity": 375,
    "purchasePrice": 190000
  }
];
const INITIAL_QUOTES = [
  {
    "market": "Busan",
    "product": "Dried mango",
    "quantity": 15000,
    "purchasePrice": 88000,
    "purchasePriceVat": 95040,
    "delivery": "EXW",
    "sellingPriceVnd": 106504.13729674087,
    "sellingPriceUsd": 4.096312972951572
  },
  {
    "market": "Turkey",
    "product": "Dried passion fruit",
    "quantity": 10000,
    "purchasePrice": 130000,
    "purchasePriceVat": 140400,
    "delivery": "EXW",
    "sellingPriceVnd": 157347.84790190152,
    "sellingPriceUsd": 6.051840303919289
  },
  {
    "market": "Maxidi",
    "product": "Dried banana Premium",
    "quantity": 500,
    "purchasePrice": 90000,
    "purchasePriceVat": 97200,
    "delivery": "EXW",
    "sellingPriceVnd": 111844.94170266879,
    "sellingPriceUsd": 4.301728527025722
  },
  {
    "market": "maxidi",
    "product": "Dried dragon fruit, white",
    "quantity": 375,
    "purchasePrice": 175000,
    "purchasePriceVat": 189000,
    "delivery": "EXW",
    "sellingPriceVnd": 216581.86237190504,
    "sellingPriceUsd": 8.330071629688655
  },
  {
    "market": "maxidi",
    "product": "Dried dragon fruit, red",
    "quantity": 375,
    "purchasePrice": 190000,
    "purchasePriceVat": 205200,
    "delivery": "EXW",
    "sellingPriceVnd": 234946.17111126267,
    "sellingPriceUsd": 9.036391196587026
  },
  {
    "market": "maxidi",
    "product": "Dried soursop",
    "quantity": 10000,
    "purchasePrice": 230000,
    "purchasePriceVat": 248400,
    "delivery": "EXW",
    "sellingPriceVnd": 271021.4712902723,
    "sellingPriceUsd": 10.423902741933551
  },
  {
    "market": "maxidi",
    "product": "Dried Aloe Vera",
    "quantity": 10000,
    "purchasePrice": 270000,
    "purchasePriceVat": 291600,
    "delivery": "EXW",
    "sellingPriceVnd": 317934.37823200825,
    "sellingPriceUsd": 12.228245316615702
  },
  {
    "market": "maxidi",
    "product": "Artiso flower soft dried",
    "quantity": 375,
    "purchasePrice": 120000,
    "purchasePriceVat": 129600,
    "delivery": "EXW",
    "sellingPriceVnd": 149126.58893689173,
    "sellingPriceUsd": 5.735638036034297
  },
  {
    "market": "LTT",
    "product": "Hạt điều phủ chocolate Chiên",
    "quantity": 200,
    "purchasePrice": 155000,
    "purchasePriceVat": 167400,
    "delivery": "EXW",
    "sellingPriceVnd": 184267.3608422084,
    "sellingPriceUsd": 7.087206186238785
  }
];
const INITIAL_PARAMS = {
  vat: 8,                 // Thông Số!B2
  refundableVat: 6,       // Thông Số!B3
  exchangeRate: 26000,    // Thông Số!B4
  handlingPercent: 2.5,   // Bảng tính!M8
  deliveryTerm: "EXW",    // Bảng tính!O8
  fobCostMillion: 35,     // Bảng tính!P8
  interestPercentMonth: 2,// Bảng tính!R8
  interestMonths: 1,      // Bảng tính!S8
  marginPercent: 5,       // Bảng tính!V9
  shippingByValue: [
    { value: 10, percent: 7 }, { value: 50, percent: 5 },
    { value: 100, percent: 4 }, { value: 250, percent: 3.25 },
    { value: 500, percent: 2.6 }, { value: 1000, percent: 2.25 },
    { value: 1500, percent: 2 }, { value: 2000, percent: 2 }
  ],
  shippingByWeight: [
    { kg: 100, vndPerKg: 4000 }, { kg: 250, vndPerKg: 3100 },
    { kg: 500, vndPerKg: 2800 }, { kg: 1000, vndPerKg: 2550 },
    { kg: 3000, vndPerKg: 2250 }, { kg: 7000, vndPerKg: 1950 },
    { kg: 10000, vndPerKg: 1800 }, { kg: 15000, vndPerKg: 1730 }
  ]
};

// Excel dùng hồi quy lũy thừa y = c*x^b trên bảng phí.
// Tính hệ số bằng hồi quy tuyến tính của ln(y) theo ln(x).
function powerRegression(points, xKey, yKey) {
  const p = points.filter(v => Number(v[xKey]) > 0 && Number(v[yKey]) > 0);
  if (p.length < 2) return { b: 0, c: 0 };
  const xs = p.map(v => Math.log(Number(v[xKey])));
  const ys = p.map(v => Math.log(Number(v[yKey])));
  const mx = xs.reduce((a,b)=>a+b,0)/xs.length;
  const my = ys.reduce((a,b)=>a+b,0)/ys.length;
  const b = xs.reduce((s,x,i)=>s+(x-mx)*(ys[i]-my),0) /
            xs.reduce((s,x)=>s+(x-mx)**2,0);
  return { b, c: Math.exp(my-b*mx) };
}
const money = n => Number.isFinite(Number(n))
  ? new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 }).format(Number(n)) : "—";
const pct = n => Number.isFinite(Number(n)) ? `${Number(n).toFixed(2)}%` : "—";
const safe = n => Number.isFinite(Number(n)) ? Number(n) : 0;
const million = n => safe(n) / 1_000_000;

function calculate(item, p, regression) {
  const qty = safe(item.quantity);
  const buy = safe(item.purchasePrice);
  const buyCapital = million(qty * buy);                  // H = F*G/1,000,000
  const buyWithVat = buy * (1 + p.vat / 100);             // I = G*(1+VAT)
  const capitalWithVat = buyCapital * (1 + p.vat / 100);// J = H*(1+VAT)
  const shippingPercent = regression.c * Math.pow(Math.max(capitalWithVat, 0), regression.b);
  const costAfterShipping = capitalWithVat + capitalWithVat * shippingPercent / 100; // L
  const handlingCost = costAfterShipping * p.handlingPercent / 100; // M/N
  const directCost = costAfterShipping + handlingCost;
  const selectedDelivery = item.delivery || p.deliveryTerm;
  const fobCost = selectedDelivery === "FOB" ? p.fobCostMillion : 0;
  const costByDelivery = directCost + fobCost;            // Q
  const financeCost = costByDelivery * p.interestPercentMonth / 100 * p.interestMonths; // T
  const costIncludingFinance = costByDelivery + financeCost; // U
  const marginValue = costIncludingFinance * safe(item.marginPercent ?? p.marginPercent) / 100; // W
  const saleValue = costIncludingFinance + marginValue;  // Y, million VND
  const saleUsdValue = saleValue * 1_000_000 / p.exchangeRate; // Z
  const saleVndKg = qty > 0 ? saleValue * 1_000_000 / qty : 0; // AA
  const saleUsdKg = qty > 0 ? saleUsdValue / qty : 0; // AB
  const saleNoVatVndKg = saleVndKg * (1 - p.vat / 100);
  const saleNoVatUsdKg = saleUsdKg * (1 - p.vat / 100);
  const inputVatRefund = million(qty * safe(item.purchasePrice) * p.refundableVat / 100);
  const profitBeforeVat = saleValue - buyCapital;
  const domesticSaleWithVat = saleVndKg * (1 + p.vat / 100);
  const orderValueMillion = qty * domesticSaleWithVat / 1_000_000;
  // Các chỉ tiêu hiệu quả kinh doanh ở vùng L:Y của Excel.
  const entrustedCapital = buyCapital;                         // L = C*D/1,000,000
  const entrustedRevenue = million(qty * saleVndKg);           // M = C*G/1,000,000
  const entrustedProfit = entrustedRevenue - entrustedCapital;// O = M-L
  const entrustedMargin = entrustedRevenue ? entrustedProfit / entrustedRevenue * 100 : 0; // N
  const importExportCapitalVat = million(qty * buyWithVat);    // P/U = C*E/1,000,000
  const importExportRevenue = million(qty * saleVndKg);        // Q = C*G/1,000,000
  const refundableVatValue = million(qty * buyWithVat * p.refundableVat / 100); // R
  const importExportProfitAfterRefund = refundableVatValue + importExportRevenue - importExportCapitalVat; // T
  const importExportMarginAfterRefund = (refundableVatValue + importExportRevenue)
    ? importExportProfitAfterRefund / (refundableVatValue + importExportRevenue) * 100 : 0; // S
  const domesticCapitalVat = importExportCapitalVat;            // U
  const domesticRevenueVat = million(qty * domesticSaleWithVat); // V
  const domesticVatPayable = million(qty * (domesticSaleWithVat - saleVndKg - (buyWithVat - buy))); // W
  const domesticProfitAfterVat = domesticRevenueVat - domesticVatPayable - domesticCapitalVat; // Y
  const domesticMarginAfterVat = domesticRevenueVat ? domesticProfitAfterVat / domesticRevenueVat * 100 : 0; // X
  return {
    buyCapital, buyWithVat, capitalWithVat, shippingPercent, costAfterShipping,
    handlingCost, directCost, fobCost, costByDelivery, financeCost,
    costIncludingFinance, marginValue, saleValue, saleUsdValue, saleVndKg,
    saleUsdKg, saleNoVatVndKg, saleNoVatUsdKg, inputVatRefund,
    profitBeforeVat, domesticSaleWithVat, orderValueMillion,
    entrustedCapital, entrustedRevenue, entrustedProfit, entrustedMargin,
    importExportCapitalVat, importExportRevenue, refundableVatValue,
    importExportProfitAfterRefund, importExportMarginAfterRefund,
    domesticCapitalVat, domesticRevenueVat, domesticVatPayable,
    domesticProfitAfterVat, domesticMarginAfterVat,
    vatPayableEstimate: domesticVatPayable
  };
}

function downloadCsv(filename, rows) {
  const csv = rows.map(row => row.map(v => `"${String(v ?? "").replaceAll('"','""')}"`).join(",")).join("\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [params, setParams] = useState(INITIAL_PARAMS);
  const [suppliers, setSuppliers] = useState(INITIAL_SUPPLIERS);
  const [quotes, setQuotes] = useState(INITIAL_QUOTES);
  const [tab, setTab] = useState("supplier");
  const regression = useMemo(() => powerRegression(params.shippingByValue, "value", "percent"), [params.shippingByValue]);
  const weightRegression = useMemo(() => powerRegression(params.shippingByWeight, "kg", "vndPerKg"), [params.shippingByWeight]);
  const setParam = (key, value) => setParams(old => ({ ...old, [key]: value }));
  const updateSupplier = (id, key, value) => setSuppliers(old => old.map(x => x.id === id ? { ...x, [key]: value } : x));
  const updateQuote = (index, key, value) => setQuotes(old => old.map((x,i) => i === index ? { ...x, [key]: value } : x));
  const computedSuppliers = suppliers.filter(x => x.product || x.supplier).map(x => ({...x, result: calculate(x, params, regression)}));
  const computedQuotes = quotes.map(q => ({...q, result: calculate({
    quantity: q.quantity, purchasePrice: q.purchasePrice, delivery: q.delivery,
    marginPercent: params.marginPercent
  }, params, regression)}));
  const totalQty = quotes.reduce((s,x)=>s+safe(x.quantity),0);
  const totalUsd = computedQuotes.reduce((s,x)=>s+x.result.saleUsdValue,0);

  const field = (label, value, onChange, type="number", step="any") => (
    <label className="field"><span>{label}</span><input type={type} step={step} value={value ?? ""} onChange={e=>onChange(type==="number" ? (e.target.value==="" ? "" : Number(e.target.value)) : e.target.value)} /></label>
  );

  return <main className="app">
    <style>{`
      *{box-sizing:border-box}body{margin:0;background:#f4f7f2;color:#203126;font-family:Arial,sans-serif}
      .app{max-width:1500px;margin:auto;padding:24px}.hero{background:#173f2b;color:white;padding:24px;border-radius:18px}
      h1{margin:0 0 8px;font-size:26px}.muted{color:#6b7a70;font-size:13px}.hero .muted{color:#d8e7dc}
      .tabs{display:flex;gap:8px;margin:18px 0;flex-wrap:wrap}.tabs button,.btn{border:0;border-radius:9px;padding:10px 15px;background:#e1eadf;color:#21432e;cursor:pointer;font-weight:600}
      .tabs button.active,.btn.primary{background:#24613c;color:white}.panel{background:white;border:1px solid #e1e9e1;border-radius:14px;padding:18px;margin:14px 0}
      .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}.field{display:flex;flex-direction:column;gap:6px;font-size:13px;color:#526257}
      input,select{width:100%;padding:9px;border:1px solid #ccd8cd;border-radius:8px;background:white;color:#203126}
      .tablewrap{overflow:auto;border:1px solid #e1e9e1;border-radius:10px}table{border-collapse:collapse;width:100%;min-width:1000px;font-size:13px;background:white}
      th,td{padding:9px;border-bottom:1px solid #e8eee8;text-align:left;vertical-align:middle}th{background:#edf4ed;position:sticky;top:0;z-index:1}
      td input,td select{min-width:95px}.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}
      .kpi{background:#f0f6ef;border-radius:12px;padding:14px}.kpi b{display:block;font-size:19px;margin-top:5px}
      .actions{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.small{font-size:12px}.warning{background:#fff8e6;border:1px solid #f0dfad;padding:12px;border-radius:10px;color:#72551a}
      @media(max-width:650px){.app{padding:12px}.hero{padding:18px}h1{font-size:21px}}
    `}</style>
    <header className="hero">
      <h1>Hệ thống tính giá nhập – giá bán hàng xá</h1>
      <div className="muted">Công cụ tính giá theo bảng Excel gốc · VND/kg · Triệu VND/đơn · USD/kg</div>
    </header>

    <nav className="tabs">
      <button className={tab==="supplier"?"active":""} onClick={()=>setTab("supplier")}>1. Giá nhập từ nhà cung cấp</button>
      <button className={tab==="quote"?"active":""} onClick={()=>setTab("quote")}>2. Tính báo giá khách hàng</button>
      <button className={tab==="settings"?"active":""} onClick={()=>setTab("settings")}>3. Thông số & biểu phí</button>
    </nav>

    {tab==="settings" && <section className="panel">
      <h2>Thông số chung</h2>
      <div className="grid">
        {field("VAT (%)",params.vat,v=>setParam("vat",v))}
        {field("VAT có thể hoàn lại (%)",params.refundableVat,v=>setParam("refundableVat",v))}
        {field("Tỷ giá VND/USD",params.exchangeRate,v=>setParam("exchangeRate",v))}
        {field("Hao hụt / dự phòng (%)",params.handlingPercent,v=>setParam("handlingPercent",v))}
        <label className="field"><span>Điều kiện giao hàng mặc định</span><select value={params.deliveryTerm} onChange={e=>setParam("deliveryTerm",e.target.value)}><option>EXW</option><option>FOB</option></select></label>
        {field("Chi phí FOB (triệu VND/cont)",params.fobCostMillion,v=>setParam("fobCostMillion",v))}
        {field("Lãi suất tài chính (%/tháng)",params.interestPercentMonth,v=>setParam("interestPercentMonth",v))}
        {field("Số tháng tính lãi",params.interestMonths,v=>setParam("interestMonths",v))}
        {field("Margin trước thuế (%)",params.marginPercent,v=>setParam("marginPercent",v))}
      </div>
      <h3>Biểu phí vận chuyển & giám sát theo giá trị đơn hàng</h3>
      <p className="muted">Bảng gốc: 10/7%; 50/5%; 100/4%; 250/3,25%; 500/2,6%; 1.000/2,25%; 1.500/2%; 2.000/2%. Hệ thống hồi quy y = c × x^b tương tự Excel.</p>
      <div className="tablewrap"><table><thead><tr><th>Giá trị đơn (triệu VND)</th><th>Phí (%)</th></tr></thead><tbody>{params.shippingByValue.map((x,i)=><tr key={i}><td><input type="number" value={x.value} onChange={e=>setParam("shippingByValue",params.shippingByValue.map((v,j)=>i===j?{...v,value:Number(e.target.value)}:v))}/></td><td><input type="number" value={x.percent} onChange={e=>setParam("shippingByValue",params.shippingByValue.map((v,j)=>i===j?{...v,percent:Number(e.target.value)}:v))}/></td></tr>)}</tbody></table></div>
      <p className="small">Hệ số hồi quy theo giá trị: b = {regression.b.toFixed(6)}; c = {regression.c.toFixed(6)}.</p>
      <h3>Biểu phí vận chuyển theo khối lượng</h3>
      <div className="tablewrap"><table><thead><tr><th>Khối lượng (kg)</th><th>Phí (VND/kg)</th></tr></thead><tbody>{params.shippingByWeight.map((x,i)=><tr key={i}><td><input type="number" value={x.kg} onChange={e=>setParam("shippingByWeight",params.shippingByWeight.map((v,j)=>i===j?{...v,kg:Number(e.target.value)}:v))}/></td><td><input type="number" value={x.vndPerKg} onChange={e=>setParam("shippingByWeight",params.shippingByWeight.map((v,j)=>i===j?{...v,vndPerKg:Number(e.target.value)}:v))}/></td></tr>)}</tbody></table></div>
      <p className="small">Hệ số hồi quy theo kg (tham khảo biểu phí): b = {weightRegression.b.toFixed(6)}; c = {weightRegression.c.toFixed(6)}.</p>
    </section>}

    {tab==="supplier" && <section className="panel">
      <h2>Bảng giá nhập từ nhà cung cấp</h2>
      <p className="muted">Dữ liệu sản phẩm/NCC được nạp từ các dòng có thông tin trong sheet “Bảng tính”. Sửa giá, số lượng hoặc thông tin NCC để tính lại ngay.</p>
      <div className="actions">
        <button className="btn primary" onClick={()=>setSuppliers(old=>[...old,{id:Date.now(),market:"",product:"",supplier:"",description:"",date:"",quantity:0,purchasePrice:0}])}>+ Thêm dòng NCC</button>
        <button className="btn" onClick={()=>downloadCsv("bang-gia-nha-cung-cap.csv",[["Sản phẩm","NCC","Mô tả","Số lượng kg","Giá nhập chưa VAT/kg","Vốn chưa VAT (triệu)","Giá nhập có VAT/kg","Giá bán VND/kg","Giá bán USD/kg"],...computedSuppliers.map(x=>[x.product,x.supplier,x.description,x.quantity,x.purchasePrice,x.result.buyCapital,x.result.buyWithVat,x.result.saleVndKg,x.result.saleUsdKg])])}>Xuất CSV</button>
      </div>
      <div className="tablewrap"><table><thead><tr>
        <th>Sản phẩm</th><th>Nhà cung cấp</th><th>Mô tả / quy cách</th><th>Số lượng (kg)</th><th>Giá nhập chưa VAT (VND/kg)</th><th>Vốn chưa VAT (triệu)</th><th>Giá bán dự tính (VND/kg)</th><th>Giá bán dự tính (USD/kg)</th><th>Điều kiện</th>
      </tr></thead><tbody>{computedSuppliers.map(x=><tr key={x.id}>
        <td><input value={x.product} onChange={e=>updateSupplier(x.id,"product",e.target.value)}/></td>
        <td><input value={x.supplier} onChange={e=>updateSupplier(x.id,"supplier",e.target.value)}/></td>
        <td><input value={x.description} onChange={e=>updateSupplier(x.id,"description",e.target.value)}/></td>
        <td><input type="number" value={x.quantity} onChange={e=>updateSupplier(x.id,"quantity",Number(e.target.value))}/></td>
        <td><input type="number" value={x.purchasePrice} onChange={e=>updateSupplier(x.id,"purchasePrice",Number(e.target.value))}/></td>
        <td>{money(x.result.buyCapital)}</td><td><b>{money(x.result.saleVndKg)}</b></td><td>{x.result.saleUsdKg.toFixed(2)}</td>
        <td><select value={x.delivery||params.deliveryTerm} onChange={e=>updateSupplier(x.id,"delivery",e.target.value)}><option>EXW</option><option>FOB</option></select></td>
      </tr>)}</tbody></table></div>
      <div className="warning" style={{marginTop:12}}>Giá bán dự tính ở bảng này được tính theo thông số chung hiện tại. Đây là giá mô phỏng từ công thức Excel, không phải báo giá đã xác nhận với khách hàng.</div>
    </section>}

    {tab==="quote" && <section className="panel">
      <h2>Bảng tính báo giá khách hàng</h2>
      <p className="muted">Dữ liệu khối lượng và giá nhập lấy từ vùng trích xuất báo giá trong file Excel (dòng 86–94). Có thể thay đổi trước khi xuất báo giá.</p>
      <div className="kpis">
        <div className="kpi"><span>Tổng khối lượng</span><b>{money(totalQty)} kg</b></div>
        <div className="kpi"><span>Tổng giá trị dự tính</span><b>{money(totalUsd)} USD</b></div>
        <div className="kpi"><span>Số mặt hàng</span><b>{quotes.length}</b></div>
      </div>
      <div className="actions">
        <button className="btn primary" onClick={()=>setQuotes(old=>[...old,{market:"",product:"",quantity:0,purchasePrice:0,purchasePriceVat:0,delivery:params.deliveryTerm}])}>+ Thêm sản phẩm báo giá</button>
        <button className="btn" onClick={()=>downloadCsv("export-quotation.csv",[["Thị trường/khách","Sản phẩm","Số lượng kg","Giá nhập chưa VAT VND/kg","Điều kiện","Giá bán VND/kg chưa VAT","Giá bán USD/kg","Giá trị USD"],...computedQuotes.map(x=>[x.market,x.product,x.quantity,x.purchasePrice,x.delivery,x.result.saleNoVatVndKg,x.result.saleNoVatUsdKg,x.result.saleUsdValue])])}>Xuất báo giá CSV</button>
      </div>
      <div className="tablewrap"><table><thead><tr>
        <th>Khách / thị trường</th><th>Sản phẩm</th><th>Số lượng (kg)</th><th>Giá nhập chưa VAT (VND/kg)</th><th>Giao hàng</th><th>Giá bán chưa VAT (VND/kg)</th><th>Giá bán chưa VAT (USD/kg)</th><th>Giá trị đơn (USD)</th>
      </tr></thead><tbody>{computedQuotes.map((x,i)=><tr key={i}>
        <td><input value={x.market||""} onChange={e=>updateQuote(i,"market",e.target.value)}/></td>
        <td><input value={x.product||""} onChange={e=>updateQuote(i,"product",e.target.value)}/></td>
        <td><input type="number" value={x.quantity} onChange={e=>updateQuote(i,"quantity",Number(e.target.value))}/></td>
        <td><input type="number" value={x.purchasePrice} onChange={e=>updateQuote(i,"purchasePrice",Number(e.target.value))}/></td>
        <td><select value={x.delivery||params.deliveryTerm} onChange={e=>updateQuote(i,"delivery",e.target.value)}><option>EXW</option><option>FOB</option></select></td>
        <td><b>{money(x.result.saleNoVatVndKg)}</b></td><td>{x.result.saleNoVatUsdKg.toFixed(2)}</td><td>{money(x.result.saleUsdValue)}</td>
      </tr>)}</tbody></table></div>
      <h3>Chi tiết cấu thành giá – chọn sản phẩm</h3>
      <div className="grid">
        <label className="field"><span>Sản phẩm xem chi tiết</span><select id="detailProduct" defaultValue="0">{computedQuotes.map((x,i)=><option value={i} key={i}>{x.product}</option>)}</select></label>
      </div>
      <p className="small">Bảng chi tiết tính theo cùng công thức: vốn mua có VAT → phí vận chuyển theo % giá trị đơn → hao hụt/dự phòng → phí FOB nếu chọn FOB → lãi tài chính → margin → quy đổi tỷ giá để ra giá bán chưa VAT.</p>
      <div className="tablewrap"><table><thead><tr><th>Sản phẩm</th><th>Vốn mua chưa VAT (triệu)</th><th>Vốn có VAT (triệu)</th><th>Phí vận chuyển (%)</th><th>Chi phí trực tiếp (triệu)</th><th>Phí tài chính (triệu)</th><th>Margin (triệu)</th><th>Giá bán trước VAT (triệu USD)</th></tr></thead><tbody>{computedQuotes.map((x,i)=><tr key={i}><td>{x.product}</td><td>{money(x.result.buyCapital)}</td><td>{money(x.result.capitalWithVat)}</td><td>{pct(x.result.shippingPercent)}</td><td>{money(x.result.costByDelivery)}</td><td>{money(x.result.financeCost)}</td><td>{money(x.result.marginValue)}</td><td>{money(x.result.saleUsdValue)}</td></tr>)}</tbody></table></div>
      <h3>Phân tích hiệu quả theo 3 hình thức trong Excel</h3>
      <div className="tablewrap"><table><thead><tr><th>Sản phẩm</th><th>Ủy thác: vốn (triệu)</th><th>Ủy thác: lãi (triệu)</th><th>Ủy thác: biên lãi</th><th>Nhập–xuất: VAT hoàn (triệu)</th><th>Nhập–xuất: lãi sau hoàn VAT (triệu)</th><th>Nhập–xuất: biên lãi</th><th>Bán nội địa: VAT phải nộp (triệu)</th><th>Bán nội địa: lãi sau VAT (triệu)</th><th>Bán nội địa: biên lãi</th></tr></thead><tbody>{computedQuotes.map((x,i)=><tr key={i}><td>{x.product}</td><td>{money(x.result.entrustedCapital)}</td><td>{money(x.result.entrustedProfit)}</td><td>{pct(x.result.entrustedMargin)}</td><td>{money(x.result.refundableVatValue)}</td><td>{money(x.result.importExportProfitAfterRefund)}</td><td>{pct(x.result.importExportMarginAfterRefund)}</td><td>{money(x.result.domesticVatPayable)}</td><td>{money(x.result.domesticProfitAfterVat)}</td><td>{pct(x.result.domesticMarginAfterVat)}</td></tr>)}</tbody></table></div>
    </section>}

    <footer className="muted" style={{padding:"14px 4px"}}>Bản chuyển đổi công thức Excel sang ứng dụng web. Hãy kiểm tra lại thông số, điều kiện giao hàng, VAT và tỷ giá trước khi dùng làm báo giá chính thức.</footer>
  </main>;
}
