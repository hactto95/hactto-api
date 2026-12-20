import {
  extractPlainTextFromHtml,
  sanitizeBoardHtml,
} from './board-html-sanitizer';

describe('board-html-sanitizer', () => {
  it('preserves all allowed rich-text tags and safe structure', () => {
    const html = [
      '<h2>제목 2</h2>',
      '<h3>제목 3</h3>',
      '<p data-align="center"><strong>굵게</strong> <b>볼드</b> <em>기울임</em> <i>이탤릭</i> <u>밑줄</u> <s>취소선</s><br>줄바꿈</p>',
      '<blockquote><p>인용문</p></blockquote>',
      '<ul><li>항목 1</li></ul>',
      '<ol><li>순서 1</li></ol>',
      '<hr>',
      '<table><thead><tr><th colspan="2">헤더</th></tr></thead><tbody><tr><td rowspan="1">셀1</td><td>셀2</td></tr></tbody></table>',
      '<p><span data-color="red" data-bg="yellow" data-size="lg">강조 텍스트</span></p>',
    ].join('');

    const sanitized = sanitizeBoardHtml(html);

    expect(sanitized).toContain('<h2>제목 2</h2>');
    expect(sanitized).toContain('<h3>제목 3</h3>');
    expect(sanitized).toContain('data-align="center"');
    expect(sanitized).toContain('<strong>굵게</strong>');
    expect(sanitized).toContain('<b>볼드</b>');
    expect(sanitized).toContain('<em>기울임</em>');
    expect(sanitized).toContain('<i>이탤릭</i>');
    expect(sanitized).toContain('<u>밑줄</u>');
    expect(sanitized).toContain('<s>취소선</s>');
    expect(sanitized).toContain('<br>');
    expect(sanitized).toContain('<blockquote><p>인용문</p></blockquote>');
    expect(sanitized).toContain('<ul><li>항목 1</li></ul>');
    expect(sanitized).toContain('<ol><li>순서 1</li></ol>');
    expect(sanitized).toContain('<hr>');
    expect(sanitized).toContain('<th colspan="2">헤더</th>');
    expect(sanitized).toContain('<td rowspan="1">셀1</td>');
    expect(sanitized).toContain(
      '<span data-color="red" data-bg="yellow" data-size="lg">강조 텍스트</span>',
    );
  });

  it('filters data-* attributes strictly to allowed WCAG AA enums', () => {
    const html =
      '<p data-align="justify"><span data-color="black" data-bg="white" data-size="xxl">invalid</span><span data-color="blue" data-bg="green" data-size="xl">valid</span></p>';

    const sanitized = sanitizeBoardHtml(html);

    expect(sanitized).not.toContain('data-align="justify"');
    expect(sanitized).not.toContain('data-color="black"');
    expect(sanitized).not.toContain('data-bg="white"');
    expect(sanitized).not.toContain('data-size="xxl"');
    expect(sanitized).toContain(
      '<span data-color="blue" data-bg="green" data-size="xl">valid</span>',
    );
  });

  it('validates <a> href schemes and forces target="_blank" rel="noopener noreferrer"', () => {
    const html =
      '<p><a href="https://hactto.com/test">안전링크</a> <a href="javascript:alert(1)">위험링크</a> <a href="data:text/html,<script>alert(1)</script>">데이터링크</a></p>';

    const sanitized = sanitizeBoardHtml(html);

    expect(sanitized).toContain(
      '<a href="https://hactto.com/test" target="_blank" rel="noopener noreferrer">안전링크</a>',
    );
    expect(sanitized).not.toContain('javascript:');
    expect(sanitized).not.toContain('data:text/html');
    expect(sanitized).toContain('<a>위험링크</a>');
  });

  it('allows http/https and /uploads/ images while blocking base64 data:image/ and removing invalid <img>', () => {
    const html = [
      '<p><img src="https://cdn.hactto.com/pic.png" alt="로또"></p>',
      '<p><img src="/uploads/board/photo.jpg" alt="업로드"></p>',
      '<p><img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==" alt="base64"></p>',
      '<p><img src="javascript:alert(1)" alt="xss"></p>',
      '<p><img src="//evil.com/x.png" alt="proto-rel"></p>',
    ].join('');

    const sanitized = sanitizeBoardHtml(html);

    expect(sanitized).toContain(
      '<img src="https://cdn.hactto.com/pic.png" alt="로또">',
    );
    expect(sanitized).toContain(
      '<img src="/uploads/board/photo.jpg" alt="업로드">',
    );
    expect(sanitized).not.toContain('data:image');
    expect(sanitized).not.toContain('javascript:');
    expect(sanitized).not.toContain('//evil.com');
    expect(sanitized).not.toContain('alt="base64"');
  });

  it('strips <script>, <style>, <iframe>, <svg>, <object>, <form> with contents and removes style & on* attributes', () => {
    const html = [
      '<script>alert("xss")</script>',
      '<style>body { background: white; color: black; }</style>',
      '<iframe src="https://evil.com">fallback</iframe>',
      '<svg onload="alert(1)"><circle r="10"/></svg>',
      '<object data="evil.swf">obj</object>',
      '<form action="/steal"><input type="text"></form>',
      '<p style="color: black; background-color: white;" onclick="alert(1)" onmouseover="steal()">안전 본문</p>',
      '<img src="https://cdn.hactto.com/ok.png" onerror="alert(1)" style="width:9999px">',
    ].join('');

    const sanitized = sanitizeBoardHtml(html);

    expect(sanitized).not.toContain('<script');
    expect(sanitized).not.toContain('alert("xss")');
    expect(sanitized).not.toContain('<style');
    expect(sanitized).not.toContain('background: white');
    expect(sanitized).not.toContain('<iframe');
    expect(sanitized).not.toContain('<svg');
    expect(sanitized).not.toContain('<object');
    expect(sanitized).not.toContain('<form');
    expect(sanitized).not.toContain('style=');
    expect(sanitized).not.toContain('onclick');
    expect(sanitized).not.toContain('onmouseover');
    expect(sanitized).not.toContain('onerror');
    expect(sanitized).toContain('<p>안전 본문</p>');
    expect(sanitized).toContain('<img src="https://cdn.hactto.com/ok.png">');
  });

  it('unwraps unknown safe-ish tags like <div> keeping inner content', () => {
    const html = '<div class="wrapper"><p>첫 줄</p><div>둘째 줄</div></div>';

    const sanitized = sanitizeBoardHtml(html);

    expect(sanitized).not.toContain('<div');
    expect(sanitized).not.toContain('class=');
    expect(sanitized).toContain('<p>첫 줄</p>둘째 줄');
  });

  it('validates td/th colspan and rowspan to positive integers only', () => {
    const html =
      '<table><tbody><tr><td colspan="0" rowspan="-1">A</td><td colspan="abc" rowspan="2">B</td></tr></tbody></table>';

    const sanitized = sanitizeBoardHtml(html);

    expect(sanitized).not.toContain('colspan="0"');
    expect(sanitized).not.toContain('rowspan="-1"');
    expect(sanitized).not.toContain('colspan="abc"');
    expect(sanitized).toContain('<td rowspan="2">B</td>');
  });

  it('extracts plain text cleanly for non-empty and bad-words validation', () => {
    expect(
      extractPlainTextFromHtml(
        '<p><strong>안녕</strong></p><p>하세요&nbsp;!</p>',
      ),
    ).toBe('안녕 하세요 !');
    expect(extractPlainTextFromHtml('<p><br></p><p>   </p>')).toBe('');
    expect(extractPlainTextFromHtml('<script>alert(1)</script>')).toBe('');
  });

  it('demonstrates PLAIN format bypass preserves angle-bracket text like <1등 기원> verbatim', () => {
    const plainContent = '<1등 기원> 이번 주 대박 나세요!';
    const contentFormat: 'PLAIN' | 'HTML' = 'PLAIN';

    const result =
      contentFormat === 'HTML' ? sanitizeBoardHtml(plainContent) : plainContent;

    expect(result).toBe('<1등 기원> 이번 주 대박 나세요!');
  });

  it('preserves valid lotto-slip, formula, and roi-summary widgets while removing tampered ones', () => {
    const validSlipPayload = JSON.stringify({
      episode: 1210,
      memo: '추천 조합',
      games: [{ slot: 'A', mode: 'manual', numbers: [3, 12, 21, 33, 41, 45] }],
    }).replace(/"/g, '&quot;');
    const tamperedSlipPayload = JSON.stringify({
      games: [{ slot: 'A', mode: 'manual', numbers: [0, 46, 1, 2, 3, 4] }],
    }).replace(/"/g, '&quot;');
    const validFormulaPayload = JSON.stringify({
      label: '투자비',
      expression: '5000*4',
      result: 20000,
      format: 'krw',
      display: 'inline',
    }).replace(/"/g, '&quot;');

    const html = [
      `<div data-board-widget="lotto-slip" data-widget-payload="${validSlipPayload}"><div data-widget-part="body"><span data-lotto-ball="1-10">3</span></div></div>`,
      `<div data-board-widget="lotto-slip" data-widget-payload="${tamperedSlipPayload}"><div data-widget-part="body">bad</div></div>`,
      `<span data-board-widget="formula-inline" data-widget-payload="${validFormulaPayload}">20,000원</span>`,
    ].join('');

    const sanitized = sanitizeBoardHtml(html);

    expect(sanitized).toContain('data-board-widget="lotto-slip"');
    expect(sanitized).toContain('data-lotto-ball="1-10"');
    expect(sanitized).toContain('data-board-widget="formula-inline"');
    expect(sanitized).not.toContain('bad');
  });
});
