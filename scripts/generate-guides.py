import os
from pathlib import Path
import markdown
import re
import json

docs_dir = Path(__file__).resolve().parents[1] / "public" / "개발가이드"
output_dir = docs_dir

def make_html_layout(title, body_content, doc_list, current_filename):
    # Left Sidebar content
    sidebar_links = []
    for doc in doc_list:
        is_active = "active" if doc["filename"] == current_filename else ""
        sidebar_links.append(f"""
        <li class="doc-item">
            <a href="{doc['html_filename']}" class="doc-link {is_active}">
                <span class="doc-number">{doc['number']}</span>
                <span class="doc-title">{doc['title']}</span>
            </a>
        </li>
        """)
    sidebar_links_html = "\n".join(sidebar_links)
    
    return f"""<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{title}</title>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Fira+Code:wght@400;500&display=swap">
    <script src="https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.min.js"></script>
    <link rel="stylesheet" href="guide-shell.css">
</head>
<body>
    <div class="layout">
        <!-- LEFT SIDEBAR -->
        <aside class="left-sidebar">
            <div class="sidebar-header">
                <div class="sidebar-logo-text">AI-First 개발 표준 가이드</div>
                <div class="search-container">
                    <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                    <input type="text" id="search-input" class="search-input" aria-label="가이드 검색" placeholder="가이드 검색...">
                </div>
            </div>
            <ul class="doc-list">
                {sidebar_links_html}
            </ul>
        </aside>

        <!-- MIDDLE CONTENT -->
        <main class="main-content">
            <div class="content-container">
                <div class="content-wrapper">
                    {body_content}
                </div>
            </div>
        </main>

        <!-- RIGHT SIDEBAR (TOC) -->
        <aside class="right-sidebar">
            <div class="toc-title">이 페이지 목차</div>
            <ul class="toc-list" id="toc-list">
                <!-- Javascript will build items -->
            </ul>
        </aside>
    </div>

    <!-- Initialization Scripts -->
    <script src="guide-shell.js"></script>
</body>
</html>
"""

def parse_alert_blocks(html_content):
    # Match blockquotes with [!NOTE] style markers
    pattern = r'<blockquote>\s*<p>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](.*?)</p>\s*</blockquote>'
    
    def replacer(match):
        alert_type = match.group(1).lower()
        if alert_type == 'caution' or alert_type == 'warning':
            alert_class = 'warning'
        elif alert_type == 'important':
            alert_class = 'danger'
        elif alert_type == 'tip':
            alert_class = 'tip'
        else:
            alert_class = 'note'
            
        content = match.group(2).strip()
        content = re.sub(r'^<br\s*/?>', '', content).strip()
        
        emoji_map = {
            'note': 'ℹ️',
            'tip': '💡',
            'warning': '⚠️',
            'danger': '🚨'
        }
        emoji = emoji_map.get(alert_class, 'ℹ️')
        
        return f'<div class="alert alert-{alert_class}"><strong>{emoji} {match.group(1)}</strong><div style="margin-top: 8px;">{content}</div></div>'
        
    return re.sub(pattern, replacer, html_content, flags=re.DOTALL)

def wrap_tables_in_div(html_content):
    return re.sub(r'(<table>.*?</table>)', r'<div class="table-responsive">\1</div>', html_content, flags=re.DOTALL)

def format_mermaid_blocks(html_content):
    # Convert <pre><code class="language-mermaid">...</code></pre> to <div class="mermaid">...</div>
    pattern = r'<pre><code class="language-mermaid">(.*?)</code></pre>'
    
    def replacer(match):
        # Keep html entities intact inside code block to prevent html syntax errors.
        # Mermaid JS natively parses html entities inside graph nodes.
        code_text = match.group(1)
        return f'<pre class="mermaid">{code_text.strip()}</pre>'
        
    return re.sub(pattern, replacer, html_content, flags=re.DOTALL)

def get_h1_title(md_text, filename):
    # Extract first H1 text as clean title
    h1_match = re.search(r'^#\s+(.+)$', md_text, re.MULTILINE)
    if h1_match:
        return h1_match.group(1).strip()
        
    # Fallback title from filename
    # E.g. "01_TypeScript_심화_가이드.md" -> "TypeScript 심화 가이드"
    clean_name = re.sub(r'^\d+_(.+)\.md$', r'\1', filename)
    clean_name = clean_name.replace('_', ' ')
    return clean_name

def remove_ascii_diagrams(md_text):
    lines = md_text.splitlines()
    output_lines = []
    
    in_block = False
    block_lang = ""
    block_lines = []
    block_backticks_count = 0
    
    for line in lines:
        stripped = line.strip()
        backtick_match = re.match(r'^(~{3,}|`{3,})', stripped)
        
        if backtick_match:
            backtick_str = backtick_match.group(1)
            backtick_count = len(backtick_str)
            backtick_char = backtick_str[0]
            
            if in_block:
                if backtick_count >= block_backticks_count and stripped.startswith(backtick_char * block_backticks_count):
                    in_block = False
                    content = "\n".join(block_lines)
                    diagram_chars = [
                        '+--', '├──', '└──', '│', '▼', '├─', '└─', '──→', '──┐', '──┘', 
                        '┌─', '└─', '───', '─────', '┌───', '└───', '┌', '┐', '└', '┘'
                    ]
                    
                    is_diagram = False
                    if block_lang.lower() in ["text", ""]:
                        diagram_line_count = 0
                        for bl in block_lines:
                            if any(char in bl for char in diagram_chars):
                                diagram_line_count += 1
                        
                        if len(block_lines) > 0 and (diagram_line_count / len(block_lines)) >= 0.3:
                            is_diagram = True
                        elif any(char in content for char in ['+---------', '┌─────', '└───', '──→', '──┐', '──┘', '│    ', '│   ']):
                            is_diagram = True
                    
                    if is_diagram:
                        preview = block_lines[0][:35] if block_lines else ""
                        print(f"Removed redundant ASCII diagram block: {preview}...")
                    else:
                        lang_str = backtick_char * block_backticks_count + block_lang
                        output_lines.append(lang_str)
                        output_lines.extend(block_lines)
                        output_lines.append(backtick_char * block_backticks_count)
                    
                    block_lines = []
                    block_lang = ""
                    block_backticks_count = 0
                else:
                    block_lines.append(line)
            else:
                in_block = True
                block_backticks_count = backtick_count
                block_lang = stripped[backtick_count:].strip()
                block_lines = []
        else:
            if in_block:
                block_lines.append(line)
            else:
                output_lines.append(line)
                
    return "\n".join(output_lines)

def build_guides():
    # 1. Collect all md files and sort
    files = sorted([f for f in os.listdir(docs_dir) if f.endswith(".md")])
    
    doc_list = []
    for f in files:
        md_path = os.path.join(docs_dir, f)
        with open(md_path, 'r', encoding='utf-8') as file_obj:
            content = file_obj.read()
            
        title = get_h1_title(content, f)
        
        # Parse document numbering
        # E.g. "00_종합_가이드_목차.md" -> "00"
        num_match = re.match(r'^(\d+)', f)
        number = num_match.group(1) if num_match else "00"
        
        # Clean title (remove number prefix if it's already in the h1)
        # E.g. "0. 먼저 알고 가기" -> "먼저 알고 가기" or "00. 종합 목차"
        title = re.sub(r'^\d+\.\s*', '', title)
        
        html_filename = f.replace(".md", ".html")
        
        doc_list.append({
            "filename": f,
            "html_filename": html_filename,
            "number": number,
            "title": title
        })
        
    print(f"Collected {len(doc_list)} guides. Starting conversion...")
    
    # 2. Convert each file
    for doc in doc_list:
        md_path = os.path.join(docs_dir, doc["filename"])
        html_path = os.path.join(output_dir, doc["html_filename"])
        
        with open(md_path, 'r', encoding='utf-8') as f:
            md_text = f.read()
            
        # Clean ASCII diagrams before parsing to avoid redundancy
        md_text = remove_ascii_diagrams(md_text)
        
        # Parse to html
        html_body = markdown.markdown(md_text, extensions=['tables', 'fenced_code', 'toc'])
        
        # Post-processings
        html_body = parse_alert_blocks(html_body)
        html_body = wrap_tables_in_div(html_body)
        html_body = format_mermaid_blocks(html_body)
        
        # Wrap into standard layout
        full_html = make_html_layout(
            title=f"{doc['number']}. {doc['title']} - 프론트엔드 개발 가이드",
            body_content=html_body,
            doc_list=doc_list,
            current_filename=doc["filename"]
        )
        
        with open(html_path, 'w', encoding='utf-8') as out_f:
            out_f.write(full_html)
            
        print(f"Converted: {doc['filename']} -> {doc['html_filename']}")
        
    # 3. Create index.html pointing to 00_종합_가이드_목차.html
    index_path = os.path.join(output_dir, "index.html")
    index_content = """<!DOCTYPE html>
<html lang="ko">
<head>
    <meta http-equiv="refresh" content="0; url=00_종합_가이드_목차.html">
    <title>Redirecting...</title>
</head>
<body>
    <p>Redirecting to <a href="00_종합_가이드_목차.html">00_종합_가이드_목차.html</a>...</p>
</body>
</html>
"""
    with open(index_path, 'w', encoding='utf-8') as f:
        f.write(index_content)
        
    print("Successfully built index.html redirection.")

if __name__ == "__main__":
    build_guides()
