export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const method = request.method;

    if (pathname === '/blog' && method === 'GET') return handleBlogList(env);

    const slugMatch = pathname.match(/^\/blog\/([^/]+)$/);
    if (slugMatch && method === 'GET') return handleBlogPost(env, slugMatch[1]);

    if (pathname === '/blog/publish' && method === 'POST') return handlePublish(request, env);

    return new Response('Not Found', { status: 404 });
  },
};

// ─── Route handlers ───────────────────────────────────────────────────────────

async function handleBlogList(env) {
  const { results } = await env.DB.prepare(
    `SELECT id, title, slug, topic, published_at, created_at
     FROM posts WHERE status = 'published'
     ORDER BY published_at DESC`
  ).all();
  return html(blogListPage(results));
}

async function handleBlogPost(env, slug) {
  const post = await env.DB.prepare(
    `SELECT * FROM posts WHERE slug = ? AND status = 'published'`
  ).bind(slug).first();

  if (!post) return html(notFoundPage(), 404);
  return html(blogPostPage(post));
}

async function handlePublish(request, env) {
  const key = request.headers.get('x-publish-key');
  if (!env.PUBLISH_KEY || key !== env.PUBLISH_KEY) {
    return json({ error: 'Unauthorized' }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const { record_id, slug, title, body: postBody, linkedin_draft, topic, tone } = body;

  if (!slug || !title || !postBody) {
    return json({ error: 'Missing required fields: slug, title, body' }, 400);
  }

  try {
    await env.DB.prepare(
      `INSERT INTO posts (id, title, slug, body, topic, tone, linkedin_draft, status, created_at, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'published', datetime('now'), datetime('now'))`
    ).bind(
      record_id ?? null,
      title,
      slug,
      postBody,
      topic ?? null,
      tone ?? null,
      linkedin_draft ?? null
    ).run();
  } catch (e) {
    return json({ error: e.message }, 500);
  }

  return json({ success: true, slug });
}

// ─── Response helpers ─────────────────────────────────────────────────────────

function html(content, status = 200) {
  return new Response(content, {
    status,
    headers: { 'Content-Type': 'text/html;charset=UTF-8' },
  });
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// ─── Shared HTML primitives ───────────────────────────────────────────────────

const SHARED_HEAD = `
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=DM+Sans:wght@300;400;500&display=swap" rel="stylesheet">`;

const BASE_CSS = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --navy: #0f1c2e; --navy-mid: #1a2f47; --navy-light: #243d5c;
    --cream: #f7f4ee; --cream-dark: #ede9e0;
    --amber: #c8873a; --amber-light: #e8a556;
    --slate: #8fa3b8; --text: #1a2535; --text-muted: #5a7080;
    --white: #ffffff;
  }
  html { scroll-behavior: smooth; }
  body { font-family: 'DM Sans', sans-serif; font-weight: 300; color: var(--text); background: var(--cream); line-height: 1.7; font-size: 16px; }
  nav {
    position: fixed; top: 0; left: 0; right: 0; z-index: 100;
    display: flex; align-items: center; justify-content: space-between;
    padding: 1.25rem 2.5rem;
    background: rgba(247,244,238,0.92); backdrop-filter: blur(12px);
    border-bottom: 1px solid rgba(15,28,46,0.08);
  }
  .nav-logo { font-family: 'Instrument Serif', serif; font-size: 1.4rem; color: var(--navy); text-decoration: none; letter-spacing: -0.02em; }
  .nav-logo span { color: var(--amber); }
  nav ul { list-style: none; display: flex; gap: 2.5rem; align-items: center; }
  nav ul a { text-decoration: none; color: var(--text-muted); font-size: 0.875rem; font-weight: 400; letter-spacing: 0.01em; transition: color 0.2s; }
  nav ul a:hover, nav ul a.active { color: var(--navy); }
  .nav-cta { background: var(--navy) !important; color: var(--cream) !important; padding: 0.55rem 1.3rem; border-radius: 4px; font-weight: 400 !important; transition: background 0.2s !important; }
  .nav-cta:hover { background: var(--navy-mid) !important; color: var(--cream) !important; }
  footer { background: var(--navy); padding: 3rem 2.5rem; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 1rem; border-top: 1px solid rgba(143,163,184,0.1); }
  .footer-logo { font-family: 'Instrument Serif', serif; font-size: 1.2rem; color: var(--cream); text-decoration: none; }
  .footer-logo span { color: var(--amber); }
  footer p { font-size: 0.8rem; color: var(--slate); }
  footer a { color: var(--slate); text-decoration: none; font-size: 0.8rem; transition: color 0.2s; }
  footer a:hover { color: var(--cream); }
  @media (max-width: 768px) {
    nav { padding: 1rem 1.25rem; }
    nav ul { display: none; }
    footer { flex-direction: column; text-align: center; }
  }`;

const NAV = `<nav>
  <a href="/" class="nav-logo">Vaulta <span>Security</span></a>
  <ul>
    <li><a href="/#audit">What We Check</a></li>
    <li><a href="/#how">How It Works</a></li>
    <li><a href="/#services">Services</a></li>
    <li><a href="/blog" class="active">Blog</a></li>
    <li><a href="/#contact" class="nav-cta">Get Your Free Audit</a></li>
  </ul>
</nav>`;

const FOOTER = `<footer>
  <a href="/" class="footer-logo">Vaulta <span>Security</span></a>
  <p>WordPress &amp; WooCommerce security for small businesses · DMV Area</p>
  <p>© 2025 Vaulta Security · <a href="mailto:vaultasecurity.business@gmail.com">vaultasecurity.business@gmail.com</a></p>
</footer>`;

// ─── Page templates ───────────────────────────────────────────────────────────

function blogListPage(posts) {
  const cards = posts.length === 0
    ? `<p class="no-posts">No posts published yet. Check back soon.</p>`
    : posts.map(p => {
        const date = fmtDate(p.published_at || p.created_at);
        const topicTag = p.topic
          ? `<span class="post-topic">${esc(p.topic)}</span>`
          : '';
        return `<a href="/blog/${esc(p.slug)}" class="post-card">
          ${topicTag}
          <h3>${esc(p.title)}</h3>
          <time>${date}</time>
          <span class="read-more">Read →</span>
        </a>`;
      }).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  ${SHARED_HEAD}
  <title>Blog — Vaulta Security</title>
  <style>
    ${BASE_CSS}
    .blog-hero {
      background: var(--navy); padding: 9rem 2.5rem 5rem;
      position: relative; overflow: hidden;
    }
    .blog-hero::before {
      content: ''; position: absolute; top: -200px; right: -100px;
      width: 500px; height: 500px;
      background: radial-gradient(circle, rgba(200,135,58,0.1) 0%, transparent 70%);
      pointer-events: none;
    }
    .blog-hero-inner { max-width: 1100px; margin: 0 auto; position: relative; z-index: 1; }
    .blog-eyebrow {
      display: inline-flex; align-items: center; gap: 0.5rem;
      font-size: 0.75rem; font-weight: 500; letter-spacing: 0.12em;
      text-transform: uppercase; color: var(--amber); margin-bottom: 1.25rem;
    }
    .blog-eyebrow::before { content: ''; display: block; width: 24px; height: 1px; background: var(--amber); }
    .blog-hero h1 {
      font-family: 'Instrument Serif', serif; font-size: clamp(2rem, 3.5vw, 3rem);
      color: var(--cream); letter-spacing: -0.02em; margin-bottom: 1rem; line-height: 1.2;
    }
    .blog-hero h1 em { font-style: italic; color: var(--amber-light); }
    .blog-hero p { color: var(--slate); font-size: 1.05rem; max-width: 520px; }
    .blog-posts { background: var(--cream); padding: 5rem 2.5rem; }
    .blog-posts-inner { max-width: 1100px; margin: 0 auto; }
    .posts-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 2rem; }
    .post-card {
      display: flex; flex-direction: column; gap: 0.75rem;
      background: var(--white); border: 1px solid var(--cream-dark);
      border-radius: 8px; padding: 2rem;
      text-decoration: none; color: inherit;
      transition: border-color 0.2s, transform 0.2s, box-shadow 0.2s;
      position: relative; overflow: hidden;
    }
    .post-card::before {
      content: ''; position: absolute; top: 0; left: 0; right: 0; height: 3px;
      background: var(--amber); transform: scaleX(0); transform-origin: left;
      transition: transform 0.3s;
    }
    .post-card:hover { border-color: rgba(200,135,58,0.3); transform: translateY(-2px); box-shadow: 0 8px 24px rgba(15,28,46,0.08); }
    .post-card:hover::before { transform: scaleX(1); }
    .post-topic {
      display: inline-block; font-size: 0.68rem; font-weight: 500;
      letter-spacing: 0.1em; text-transform: uppercase;
      background: rgba(200,135,58,0.12); color: var(--amber);
      padding: 0.25rem 0.65rem; border-radius: 3px; align-self: flex-start;
    }
    .post-card h3 {
      font-family: 'Instrument Serif', serif; font-size: 1.25rem;
      color: var(--navy); font-weight: 400; line-height: 1.3;
    }
    .post-card time { font-size: 0.8rem; color: var(--text-muted); }
    .read-more { font-size: 0.85rem; color: var(--amber); font-weight: 500; margin-top: auto; }
    .no-posts { color: var(--text-muted); text-align: center; padding: 4rem 0; }
    @media (max-width: 768px) {
      .blog-hero { padding: 7rem 1.25rem 3rem; }
      .blog-posts { padding: 3rem 1.25rem; }
      .posts-grid { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  ${NAV}
  <section class="blog-hero">
    <div class="blog-hero-inner">
      <div class="blog-eyebrow">Security Insights</div>
      <h1>Practical guidance for <em>store owners</em></h1>
      <p>Security tips, vulnerability breakdowns, and plain-English advice for keeping your WooCommerce store protected.</p>
    </div>
  </section>
  <section class="blog-posts">
    <div class="blog-posts-inner">
      <div class="posts-grid">${cards}</div>
    </div>
  </section>
  ${FOOTER}
</body>
</html>`;
}

function blogPostPage(post) {
  const date = fmtDate(post.published_at || post.created_at);
  const topicTag = post.topic
    ? `<span class="post-topic">${esc(post.topic)}</span>`
    : '';
  const bodyHtml = parseMarkdown(post.body || '');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  ${SHARED_HEAD}
  <title>${esc(post.title)} — Vaulta Security</title>
  <style>
    ${BASE_CSS}
    .post-hero {
      background: var(--navy); padding: 9rem 2.5rem 5rem;
      position: relative; overflow: hidden;
    }
    .post-hero::before {
      content: ''; position: absolute; top: -200px; right: -100px;
      width: 500px; height: 500px;
      background: radial-gradient(circle, rgba(200,135,58,0.1) 0%, transparent 70%);
      pointer-events: none;
    }
    .post-hero-inner { max-width: 760px; margin: 0 auto; position: relative; z-index: 1; }
    .post-back {
      display: inline-flex; align-items: center; gap: 0.4rem;
      font-size: 0.8rem; color: var(--slate); text-decoration: none;
      margin-bottom: 2rem; transition: color 0.2s;
    }
    .post-back:hover { color: var(--cream); }
    .post-topic {
      display: inline-block; font-size: 0.68rem; font-weight: 500;
      letter-spacing: 0.1em; text-transform: uppercase;
      background: rgba(200,135,58,0.2); color: var(--amber);
      padding: 0.25rem 0.65rem; border-radius: 3px; margin-bottom: 1.25rem;
    }
    .post-hero h1 {
      font-family: 'Instrument Serif', serif;
      font-size: clamp(1.8rem, 3.5vw, 2.8rem);
      color: var(--cream); letter-spacing: -0.02em; line-height: 1.2; margin-bottom: 1.25rem;
    }
    .post-meta { font-size: 0.85rem; color: var(--slate); }
    .post-body-wrap { background: var(--white); padding: 4rem 2.5rem 5rem; }
    .post-body { max-width: 720px; margin: 0 auto; }
    .post-body p { font-size: 1.05rem; line-height: 1.85; color: var(--text); margin-bottom: 1.5rem; }
    .post-body h2 {
      font-family: 'Instrument Serif', serif; font-size: 1.8rem; color: var(--navy);
      letter-spacing: -0.01em; margin: 2.5rem 0 1rem; line-height: 1.25;
    }
    .post-body h3 {
      font-family: 'Instrument Serif', serif; font-size: 1.35rem; color: var(--navy);
      margin: 2rem 0 0.75rem; line-height: 1.3;
    }
    .post-body h4 { font-size: 1rem; font-weight: 500; color: var(--navy); margin: 1.5rem 0 0.5rem; }
    .post-body ul, .post-body ol { margin: 0 0 1.5rem 1.5rem; }
    .post-body li { font-size: 1.05rem; line-height: 1.75; color: var(--text); margin-bottom: 0.4rem; }
    .post-body strong { font-weight: 500; color: var(--navy); }
    .post-body em { font-style: italic; }
    .post-body a { color: var(--amber); text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 2px; }
    .post-body a:hover { color: var(--amber-light); }
    .post-body code {
      font-family: 'SF Mono', 'Fira Code', Consolas, monospace; font-size: 0.875em;
      background: var(--cream-dark); color: var(--navy);
      padding: 0.15em 0.4em; border-radius: 3px;
    }
    .post-body pre {
      background: var(--navy); border-radius: 8px; padding: 1.5rem;
      overflow-x: auto; margin-bottom: 1.5rem;
    }
    .post-body pre code { background: none; color: #c8d8e8; font-size: 0.875rem; padding: 0; }
    .post-body blockquote {
      border-left: 3px solid var(--amber); padding: 0.5rem 0 0.5rem 1.5rem;
      margin: 1.5rem 0; color: var(--text-muted); font-style: italic;
    }
    .post-body hr { border: none; border-top: 1px solid var(--cream-dark); margin: 2.5rem 0; }
    .post-foot { background: var(--cream); padding: 3rem 2.5rem; border-top: 1px solid var(--cream-dark); }
    .post-foot-inner { max-width: 720px; margin: 0 auto; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 1rem; }
    .post-foot a { font-size: 0.875rem; color: var(--text-muted); text-decoration: none; transition: color 0.2s; }
    .post-foot a:hover { color: var(--navy); }
    .post-foot .cta-link { color: var(--amber); font-weight: 500; }
    .post-foot .cta-link:hover { color: var(--amber-light); }
    @media (max-width: 768px) {
      .post-hero { padding: 7rem 1.25rem 3rem; }
      .post-body-wrap { padding: 2.5rem 1.25rem 4rem; }
      .post-foot { padding: 2rem 1.25rem; }
    }
  </style>
</head>
<body>
  ${NAV}
  <section class="post-hero">
    <div class="post-hero-inner">
      <a href="/blog" class="post-back">← Back to Blog</a>
      ${topicTag}
      <h1>${esc(post.title)}</h1>
      <div class="post-meta">Published ${date}</div>
    </div>
  </section>
  <div class="post-body-wrap">
    <article class="post-body">${bodyHtml}</article>
  </div>
  <div class="post-foot">
    <div class="post-foot-inner">
      <a href="/blog">← All posts</a>
      <a href="/#contact" class="cta-link">Get a free security audit →</a>
    </div>
  </div>
  ${FOOTER}
</body>
</html>`;
}

function notFoundPage() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  ${SHARED_HEAD}
  <title>Post Not Found — Vaulta Security</title>
  <style>
    ${BASE_CSS}
    .not-found {
      min-height: 100vh; background: var(--navy);
      display: flex; align-items: center; justify-content: center;
      text-align: center; padding: 2rem;
    }
    .not-found h1 { font-family: 'Instrument Serif', serif; color: var(--cream); font-size: 2rem; margin-bottom: 1rem; }
    .not-found p { color: var(--slate); margin-bottom: 2rem; }
    .not-found a { color: var(--amber); text-decoration: none; font-weight: 500; }
    .not-found a:hover { color: var(--amber-light); }
  </style>
</head>
<body>
  ${NAV}
  <div class="not-found">
    <div>
      <h1>Post not found</h1>
      <p>This post may have been removed or the URL is incorrect.</p>
      <a href="/blog">← Back to Blog</a>
    </div>
  </div>
</body>
</html>`;
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function esc(s) {
  if (!s) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDate(dateStr) {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric', month: 'long', day: 'numeric',
    });
  } catch {
    return String(dateStr);
  }
}

// ─── Markdown renderer ────────────────────────────────────────────────────────

function parseMarkdown(md) {
  if (!md) return '';

  function escMd(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function inline(text) {
    return text
      .replace(/`([^`\n]+?)`/g, '<code>$1</code>')
      .replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*\n]+?)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  }

  const lines = md.split('\n');
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.startsWith('```')) {
      const lang = escMd(line.slice(3).trim());
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(escMd(lines[i]));
        i++;
      }
      out.push(`<pre><code${lang ? ` class="language-${lang}"` : ''}>${codeLines.join('\n')}</code></pre>`);
      i++;
      continue;
    }

    // ATX headings
    const hm = line.match(/^(#{1,4})\s+(.*)/);
    if (hm) {
      out.push(`<h${hm[1].length}>${inline(escMd(hm[2]))}</h${hm[1].length}>`);
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      out.push('<hr>');
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith('> ')) {
      const bqLines = [];
      while (i < lines.length && lines[i].startsWith('> ')) {
        bqLines.push(escMd(lines[i].slice(2)));
        i++;
      }
      out.push(`<blockquote><p>${inline(bqLines.join(' '))}</p></blockquote>`);
      continue;
    }

    // Unordered list
    if (/^[-*+] /.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*+] /.test(lines[i])) {
        items.push(`<li>${inline(escMd(lines[i].replace(/^[-*+] /, '')))}</li>`);
        i++;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\d+\. /.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\. /.test(lines[i])) {
        items.push(`<li>${inline(escMd(lines[i].replace(/^\d+\. /, '')))}</li>`);
        i++;
      }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Blank line
    if (line.trim() === '') {
      i++;
      continue;
    }

    // Paragraph — collect until a block boundary
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^#{1,6} /.test(lines[i]) &&
      !lines[i].startsWith('```') &&
      !lines[i].startsWith('> ') &&
      !/^[-*+] /.test(lines[i]) &&
      !/^\d+\. /.test(lines[i]) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      paraLines.push(escMd(lines[i]));
      i++;
    }
    if (paraLines.length) {
      out.push(`<p>${inline(paraLines.join(' '))}</p>`);
    }
  }

  return out.join('\n');
}
