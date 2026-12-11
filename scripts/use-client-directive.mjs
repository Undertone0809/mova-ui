import ts from 'typescript';

const TS_NOCHECK_PREFIX_RE = /^(\/\/[ \t]*@ts-nocheck[^\n]*\n)/;

export function countUseClientDirectives(content, fileName = 'module.tsx') {
  const file = ts.createSourceFile(fileName, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let count = 0;
  for (const statement of file.statements) {
    if (
      ts.isExpressionStatement(statement)
      && ts.isStringLiteral(statement.expression)
      && statement.expression.text === 'use client'
    ) {
      count += 1;
    }
  }
  return count;
}

export function normalizeUseClientDirective(rawContent, fileName = 'module.tsx') {
  const normalized = rawContent.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const tsNoCheckMatch = normalized.match(TS_NOCHECK_PREFIX_RE);
  const tsNoCheckPrefix = tsNoCheckMatch ? tsNoCheckMatch[1] : '';
  const remainder = tsNoCheckPrefix ? normalized.slice(tsNoCheckPrefix.length) : normalized;

  const file = ts.createSourceFile(fileName, remainder, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits = [];
  let previousKeptPrologueStmt = null;

  for (const statement of file.statements) {
    if (
      ts.isExpressionStatement(statement)
      && ts.isStringLiteral(statement.expression)
      && statement.expression.text === 'use client'
    ) {
      const rawStart = statement.getStart(file);
      const rawEnd = statement.getEnd();
      const lineStart = remainder.lastIndexOf('\n', rawStart - 1) + 1;
      const nextNewline = remainder.indexOf('\n', rawEnd);
      const lineEnd = nextNewline === -1 ? remainder.length : nextNewline;
      const beforeOnLine = remainder.slice(lineStart, rawStart);
      const afterOnLine = remainder.slice(rawEnd, lineEnd);

      // If a kept directive before this one (such as semicolon-less `"use strict"`)
      // omitted a semicolon, terminate it explicitly so removing `"use client";`
      // cannot trigger ASI continuation with a following `[` or `(`.
      if (previousKeptPrologueStmt) {
        const prevEnd = previousKeptPrologueStmt.getEnd();
        const prevText = remainder.slice(previousKeptPrologueStmt.getStart(file), prevEnd).trimEnd();
        if (!prevText.endsWith(';')) {
          edits.push({ start: prevEnd, end: prevEnd, replacement: ';', collapseBlank: false });
        }
        previousKeptPrologueStmt = null;
      }

      const previousEditEnd = edits.length > 0 ? edits[edits.length - 1].end : -1;
      const effectiveBefore = previousEditEnd >= rawStart
        ? ''
        : previousEditEnd > lineStart
          ? remainder.slice(previousEditEnd, rawStart)
          : beforeOnLine;

      if (/^[ \t]*$/.test(effectiveBefore) && /^[ \t]*$/.test(afterOnLine)) {
        const removeStart = previousEditEnd > lineStart ? Math.max(previousEditEnd, rawStart) : lineStart;
        const removeEnd = nextNewline === -1 ? lineEnd : nextNewline + 1;
        edits.push({ start: removeStart, end: removeEnd, replacement: '', collapseBlank: true });
      } else {
        let removeEnd = rawEnd;
        while (removeEnd < lineEnd && (remainder[removeEnd] === ' ' || remainder[removeEnd] === '\t')) {
          removeEnd += 1;
        }
        const replacement = /^[ \t]*$/.test(effectiveBefore) ? '' : (afterOnLine.trim().length > 0 ? ' ' : '');
        edits.push({ start: rawStart, end: removeEnd, replacement, collapseBlank: false });
      }
    } else if (
      ts.isExpressionStatement(statement) && ts.isStringLiteral(statement.expression)
    ) {
      previousKeptPrologueStmt = statement;
    } else {
      break;
    }
  }

  // Sort edits in source order and clamp against overlaps before applying right-to-left.
  edits.sort((a, b) => a.start - b.start || a.end - b.end);
  const nonOverlapping = [];
  for (const edit of edits) {
    const prev = nonOverlapping.at(-1);
    if (prev && edit.start < prev.end) {
      edit.start = prev.end;
      if (edit.end < edit.start) edit.end = edit.start;
    }
    nonOverlapping.push(edit);
  }

  let body = remainder;
  for (let i = nonOverlapping.length - 1; i >= 0; i -= 1) {
    const { start, end, replacement, collapseBlank } = nonOverlapping[i];
    const before = body.slice(0, start);
    let after = body.slice(end);
    if (collapseBlank && before.endsWith('\n\n') && after.startsWith('\n')) {
      after = after.replace(/^\n+/, '');
    }
    body = before + replacement + after;
  }
  body = body.replace(/^\n+/, '');

  const separator = tsNoCheckPrefix ? '\n' : '\n\n';
  return `${tsNoCheckPrefix}"use client";${separator}${body}`;
}

export function assertSingleUseClientDirective(label, content, fileName = 'module.tsx') {
  const count = countUseClientDirectives(content, fileName);
  if (count !== 1) {
    throw new Error(
      `Expected exactly 1 "use client"; directive in ${label}, found ${count}. Normalize client modules via normalizeUseClientDirective() in scripts/build.mjs.`,
    );
  }
  if (!/^(?:\/\/[ \t]*@ts-nocheck[^\n]*\n)?"use client";\n/.test(content)) {
    throw new Error(
      `Expected leading "use client"; directive at top of ${label}. Normalize client modules via normalizeUseClientDirective() in scripts/build.mjs.`,
    );
  }
}
