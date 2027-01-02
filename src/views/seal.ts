import { escapeHtml } from "../lib/html";
import { renderQrSvg } from "../lib/qr";
import { readUiLang } from "../lib/real-media";
import { SEAL_RECORDS, loadSealKeyRegistry, verifySealById } from "../lib/seal";
import type { SealVerificationState } from "../types";

export function renderSealVerificationHtml(state: SealVerificationState): string {
  const en = readUiLang() === "en";
  const switcher = SEAL_RECORDS.map((entry) => {
    const active = state.status !== "not_found" && state.seal.sealId === entry.sealId ? " on" : "";
    return `<a class="chip${active}" href="/s/${escapeHtml(entry.sealId)}" data-nav="seal" data-seal="${escapeHtml(entry.sealId)}">${escapeHtml(entry.sealId)}</a>`;
  }).join("");

  if (state.status === "not_found") {
    return `
      <div class="seal-switcher no-print">${switcher}</div>
      <section class="seal-sheet" data-seal-status="not_found">
        <span class="seal-badge seal-badge-danger">${en ? "NOT FOUND" : "KHÔNG TÌM THẤY"}</span>
        <h1>${en ? `Seal ${escapeHtml(state.sealId)} is not registered` : `Seal ${escapeHtml(state.sealId)} chưa được đăng ký`}</h1>
        <p>${en ? "No signed Merkle certificate matching this Seal ID was found in the Archee public registry." : "Không tìm thấy chứng chỉ Merkle có chữ ký khớp với mã Seal này trong sổ đăng ký công khai Archee."}</p>
        <div class="action-row no-print">
          <a class="btn" href="/parts" data-nav="parts">${en ? "Back to Parts Library" : "Quay lại Kho chi tiết"}</a>
        </div>
      </section>
    `;
  }

  const seal = state.seal;
  const qrSvg = renderQrSvg(state.canonicalUrl, 160);

  let badgeClass = "seal-badge-verified";
  let badgeText = en ? "VERIFIED · Ed25519" : "ĐÃ XÁC MINH · Ed25519";
  if (state.status === "revoked") {
    badgeClass = "seal-badge-warn";
    badgeText = en ? "KEY REVOKED · HISTORICAL SIGNATURE" : "KHÓA ĐÃ THU HỒI · CHỮ KÝ LỊCH SỬ";
  } else if (state.status === "invalid_signature") {
    badgeClass = "seal-badge-danger";
    badgeText = en ? "INVALID SIGNATURE · TAMPER DETECTED" : "CHỮ KÝ KHÔNG HỢP LỆ · PHÁT HIỆN CHỈNH SỬA";
  } else if (state.status === "unknown_key") {
    badgeClass = "seal-badge-danger";
    badgeText = en ? "UNKNOWN SIGNING KEY" : "KHÔNG RÕ KHÓA KÝ";
  }

  let freshnessHtml = "";
  if (state.status === "verified" || state.status === "revoked") {
    if (state.freshness.kind === "current") {
      freshnessHtml = `<span class="seal-badge seal-badge-verified">${en ? `CURRENT · rev ${state.freshness.revision}` : `HIỆN HÀNH · phiên bản ${state.freshness.revision}`}</span>`;
    } else {
      freshnessHtml = `<span class="seal-badge seal-badge-warn">${en ? `SUPERSEDED · rev ${state.freshness.revision} / ${state.freshness.latestRevision}` : `ĐÃ CŨ · phiên bản ${state.freshness.revision} / ${state.freshness.latestRevision}`}</span>`;
    }
  }

  const witnessItems = seal.witnesses
    .map(
      (w) =>
        `<li class="check-item check-${w.status === "pass" ? "pass" : w.status === "warn" ? "warn" : "error"}">${escapeHtml(w.code)} · ${escapeHtml(w.label)}</li>`,
    )
    .join("");

  return `
    <div class="seal-switcher no-print">${switcher}</div>
    <section class="seal-sheet" data-seal-status="${state.status}">
      <div class="seal-top">
        <div>
          <div class="badge-row">
            <span class="seal-badge ${badgeClass}">${badgeText}</span>
            ${freshnessHtml}
          </div>
          <h1>${escapeHtml(seal.partTitle)}</h1>
          <p class="wb-sub">${en ? `Seal ${escapeHtml(seal.sealId)} · verified against /.well-known/archee-seal-keys.json` : `Seal ${escapeHtml(seal.sealId)} · đã đối chiếu với /.well-known/archee-seal-keys.json`}</p>
        </div>
        <div class="qr-box">${qrSvg}</div>
      </div>

      <dl class="seal-kv">
        <dt>${en ? "Part slug" : "Slug chi tiết"}</dt>
        <dd><a href="/parts/${escapeHtml(seal.partSlug)}" data-nav="part" data-slug="${escapeHtml(seal.partSlug)}">${escapeHtml(seal.partSlug)}</a></dd>
        <dt>${en ? "Merkle root" : "Gốc Merkle"}</dt>
        <dd><code>${escapeHtml(seal.merkleRoot)}</code></dd>
        <dt>${en ? "Signing key" : "Khóa ký"}</dt>
        <dd><code>${escapeHtml(seal.kid)}</code></dd>
        <dt>${en ? "Issued at" : "Thời điểm cấp"}</dt>
        <dd>${escapeHtml(seal.issuedAt)}</dd>
        <dt>${en ? "Revision" : "Phiên bản"}</dt>
        <dd>${en ? `rev ${seal.revision} (latest: rev ${seal.latestRevision})` : `rev ${seal.revision} (mới nhất: rev ${seal.latestRevision})`}</dd>
        <dt>${en ? "Verification URL" : "Liên kết xác minh"}</dt>
        <dd><code>${escapeHtml(state.canonicalUrl)}</code></dd>
      </dl>

      <h2 class="wb-title">${en ? "Deterministic verification witnesses" : "Bằng chứng xác minh tất định"}</h2>
      <ul class="checks-list">${witnessItems}</ul>

      <div class="action-row no-print">
        <button class="btn btn-primary" type="button" data-action="print-seal">${en ? "Print title-block QR" : "In mã QR khung tên"}</button>
        <a class="btn" href="/parts/${escapeHtml(seal.partSlug)}" data-nav="part" data-slug="${escapeHtml(seal.partSlug)}">${en ? "Customize part" : "Tùy biến chi tiết"}</a>
        <a class="btn" href="/parts" data-nav="parts">${en ? "ISO/DIN catalog" : "Kho ISO/DIN"}</a>
      </div>
    </section>
  `;
}

export function renderSealView(
  main: HTMLElement,
  sealId: string,
  verifyTokenRef: { value: number },
): void {
  const en = readUiLang() === "en";
  const token = ++verifyTokenRef.value;
  main.innerHTML = `
    <section class="seal-sheet" data-seal-status="loading">
      <span class="seal-badge seal-badge-warn">${en ? "VERIFYING Ed25519…" : "ĐANG XÁC MINH Ed25519…"}</span>
      <h1>${en ? `Checking Seal ${escapeHtml(sealId)}` : `Đang kiểm tra Seal ${escapeHtml(sealId)}`}</h1>
      <p class="wb-sub">${en ? "Loading /.well-known/archee-seal-keys.json" : "Đang tải /.well-known/archee-seal-keys.json"}</p>
    </section>
  `;

  void (async () => {
    const registry = await loadSealKeyRegistry();
    const state = await verifySealById(sealId, registry);
    if (token !== verifyTokenRef.value) return;
    main.innerHTML = renderSealVerificationHtml(state);
  })();
}
