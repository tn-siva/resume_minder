// Turns a fully-resolved resume version + profile into a self-contained,
// print-styled HTML document. This same HTML is what Playwright renders to PDF.

function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmtMonth(d?: string | null): string {
  if (!d) return '';
  const m = /^(\d{4})-(\d{2})/.exec(d);
  if (!m) return String(d);
  return `${MONTHS[parseInt(m[2], 10) - 1] ?? ''} ${m[1]}`.trim();
}
function fmtRange(start?: string | null, end?: string | null, isCurrent?: boolean): string {
  const s = fmtMonth(start);
  const e = isCurrent ? 'Present' : fmtMonth(end);
  return [s, e].filter(Boolean).join(' – ');
}

function baseCss(): string {
  return `
    @page { size: Letter; margin: 0.6in 0.65in; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body { font-size: 10.5pt; line-height: 1.32; color: #1a1a1a; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .resume-header h1 { margin: 0; font-size: 22pt; letter-spacing: 0.3px; }
    .headline { font-size: 11pt; margin-top: 2px; }
    .contact { font-size: 9pt; color: #555; margin-top: 6px; }
    section.sec { margin-bottom: 12px; }
    h2.sec-title { font-size: 10.5pt; text-transform: uppercase; letter-spacing: 1px; margin: 0 0 7px; padding-bottom: 2px; }
    .exp-block { margin-bottom: 9px; break-inside: avoid; }
    .exp-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
    .exp-org { font-weight: 700; }
    .exp-dates { font-size: 9pt; color: #555; white-space: nowrap; }
    ul { margin: 3px 0 0; padding-left: 17px; }
    li { margin-bottom: 2px; break-inside: avoid; }
    .metric { color: #555; font-style: italic; }
    p { margin: 0 0 4px; }
    .skills-line { margin: 0; }
  `;
}

function themeCss(theme: string): string {
  if (theme === 'modern') {
    return `
      body { font-family: -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
      .resume-header { text-align: left; border-bottom: 2px solid #4f46e5; padding-bottom: 8px; margin-bottom: 14px; }
      .resume-header h1 { color: #111827; }
      .headline { color: #4f46e5; font-weight: 600; }
      h2.sec-title { color: #4f46e5; border-bottom: 1.5px solid #e3e4f6; }
    `;
  }
  // classic (default)
  return `
    body { font-family: Georgia, 'Times New Roman', serif; }
    .resume-header { text-align: center; margin-bottom: 14px; }
    .headline { color: #444; }
    h2.sec-title { border-bottom: 1px solid #333; }
  `;
}

interface Profile {
  full_name?: string | null;
  headline?: string | null;
  email?: string | null;
  phone?: string | null;
  location?: string | null;
  website?: string | null;
  linkedin?: string | null;
  github?: string | null;
}

function renderSectionBody(section: any): string {
  const items: any[] = section.items ?? [];
  if (section.type === 'summary') {
    return items.map((it) => `<p>${esc(it.text)}</p>`).join('');
  }
  if (section.type === 'skills') {
    const list = items.map((it) => esc(it.text)).filter(Boolean);
    return `<p class="skills-line">${list.join(' &nbsp;•&nbsp; ')}</p>`;
  }
  // experience / projects / education / custom: group consecutive items by source experience
  const blocks: { exp: any | null; items: any[] }[] = [];
  for (const it of items) {
    const exp = it.bullet?.experience ?? null;
    const key = exp?.id ?? null;
    const last = blocks[blocks.length - 1];
    if (last && (last.exp?.id ?? null) === key) last.items.push(it);
    else blocks.push({ exp, items: [it] });
  }
  return blocks
    .map((b) => {
      const head = b.exp
        ? `<div class="exp-head">
             <div class="exp-left"><span class="exp-org">${esc(b.exp.org)}</span><span class="exp-title"> — ${esc(b.exp.title)}</span></div>
             <div class="exp-dates">${esc(fmtRange(b.exp.start_date, b.exp.end_date, b.exp.is_current))}${b.exp.location ? ' · ' + esc(b.exp.location) : ''}</div>
           </div>`
        : '';
      const lis = b.items
        .map(
          (it) =>
            `<li>${esc(it.text)}${it.bullet?.metric ? ` <span class="metric">(${esc(it.bullet.metric)})</span>` : ''}</li>`,
        )
        .join('');
      return `<div class="exp-block">${head}<ul>${lis}</ul></div>`;
    })
    .join('');
}

export function renderResumeHTML(version: any, profile: Profile, theme = 'classic'): string {
  const sections: any[] = (version.sections ?? []).filter((s: any) => (s.items ?? []).length > 0);

  const contact = [profile.email, profile.phone, profile.location, profile.website, profile.linkedin, profile.github]
    .filter(Boolean)
    .map(esc)
    .join(' &nbsp;·&nbsp; ');

  const headline = profile.headline || version.target_role || '';

  const header = `
    <header class="resume-header">
      <h1>${esc(profile.full_name || 'Your Name')}</h1>
      ${headline ? `<div class="headline">${esc(headline)}</div>` : ''}
      ${contact ? `<div class="contact">${contact}</div>` : ''}
    </header>`;

  const body = sections
    .map(
      (s) => `<section class="sec"><h2 class="sec-title">${esc(s.title)}</h2>${renderSectionBody(s)}</section>`,
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(profile.full_name || version.name)}</title>
<style>${baseCss()}${themeCss(theme)}</style>
</head>
<body>
${header}
${body}
</body>
</html>`;
}
