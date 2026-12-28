import { appendFile } from 'node:fs/promises';
import { relative } from 'node:path';
import { writeReport } from './print.mjs';
import { filterResults, scanPath152Fz, scanUrl152Fz } from './scanner.mjs';
import { shouldFail } from './rules.mjs';
import { formatMarkdown, formatReport, redactPublisher, summarizeResults } from './report.mjs';
import { BOT_CLI_URL, FREE_MAX_PAGES, LICENSED_MAX_PAGES, SITE_PRICING_URL, isLicensedOptions } from './license.mjs';

export function getActionInput(name, env = process.env) {
  const key = 'INPUT_' + name.replace(/ /g, '_').toUpperCase();
  return String(env[key] ?? '').trim();
}

function splitList(raw) {
  return String(raw || '')
    .split(/[\r\n,]+/)
    .map(s => s.trim())
    .filter(Boolean);
}

export async function runAction(env = process.env, deps = {}) {
  const urlInput = getActionInput('url', env);
  const fileInput = getActionInput('file', env);
  const failOn = getActionInput('fail-on', env) || 'high';
  const format = getActionInput('format', env).toLowerCase() || 'markdown';
  const reportFile = getActionInput('report-file', env);
  const ignoreRules = splitList(getActionInput('ignore-rule', env));
  const ignorePaths = splitList(getActionInput('ignore-path', env));
  const timeoutMs = Number(getActionInput('timeout-ms', env) || 15000);
  const allowPrivate = getActionInput('allow-private', env).toLowerCase() === 'true';
  const fixes = getActionInput('suggest-fixes', env).toLowerCase();
  if (fixes && !['true', 'false'].includes(fixes)) {
    throw new Error('Укажите true или false для параметра suggest-fixes.');
  }
  const suggestFixes = fixes === 'true';
  const whiteLabelInput = getActionInput('white-label', env).toLowerCase();
  if (whiteLabelInput && !['true', 'false'].includes(whiteLabelInput)) {
    throw new Error('Параметр "white-label" должен иметь значение "true" или "false".');
  }
  const whiteLabel = whiteLabelInput === 'true';
  const licenseKey = getActionInput('license-key', env) || String(env.RKN_LICENSE_KEY || '').trim();
  const licensed = isLicensedOptions({ licenseKey, publicKeySpkiB64: deps.publicKeySpkiB64 });

  if (/[\r\n]/.test(reportFile)) {
    throw new Error('Укажите один путь в "report-file" без переноса строки.');
  }

  if (reportFile && [env.GITHUB_OUTPUT, env.GITHUB_STEP_SUMMARY].some(p => p && !relative(p, reportFile))) {
    throw new Error('Укажите в "report-file" отдельный путь для отчёта.');
  }

  if (!urlInput && !fileInput) {
    throw new Error('Укажите входной параметр "url" или "file" для rkn-152fz-check.');
  }

  const rawResults = [];
  if (urlInput) {
    const urls = urlInput.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const maxAllowed = licensed ? LICENSED_MAX_PAGES : FREE_MAX_PAGES;
    if (urls.length > maxAllowed) {
      throw new Error(
        `Бесплатный режим GitHub Action ограничен ${FREE_MAX_PAGES} URL за прогон (передано ${urls.length}). `
        + `Передайте подписанный ключ RKN1 в license-key (до ${LICENSED_MAX_PAGES} URL): ${SITE_PRICING_URL} (${BOT_CLI_URL}).`
      );
    }
    for (const url of urls) {
      rawResults.push(await scanUrl152Fz(url, { timeoutMs, allowPrivate, ...deps }));
    }
  }
  if (fileInput) {
    for (const p of fileInput.split(/\r?\n/).map(s => s.trim()).filter(Boolean)) {
      rawResults.push(...(await scanPath152Fz(p, { ignorePaths, ignoreRules })));
    }
  }

  const results = filterResults(rawResults, { ignoreRules, ignorePaths });
  const summary = summarizeResults(results);
  const failed = shouldFail(results, failOn);
  const output = formatReport(results, format, {
    whiteLabel, suggestFixes, licenseKey, licensed, failOn, baseDir: env.GITHUB_WORKSPACE || process.cwd(),
  });

  if (reportFile) await writeReport(reportFile, output, format, results);
  if (env.GITHUB_STEP_SUMMARY) {
    const rawMarkdown = format === 'pr-comment' ? output : formatMarkdown(results, { whiteLabel, suggestFixes, licenseKey, licensed });
    const markdown = whiteLabel ? redactPublisher(rawMarkdown) : rawMarkdown;
    await appendFile(env.GITHUB_STEP_SUMMARY, markdown + '\n', 'utf8');
  }

  if (env.GITHUB_OUTPUT) {
    const lines = [
      `findings-count=${summary.total}`,
      `critical-count=${summary.critical}`,
      `score=${summary.score}`,
      `grade=${summary.grade}`,
      `risk-level=${summary.riskLevel}`,
      `passed=${failed ? 'false' : 'true'}`,
      `report-path=${reportFile}`,
    ].join('\n') + '\n';
    await appendFile(env.GITHUB_OUTPUT, lines, 'utf8');
  }

  return { summary, failed, output, results };
}

const isMain = process.argv[1] && process.argv[1].replaceAll('\\', '/').endsWith('/action-runner.mjs');
if (isMain) {
  try {
    const { output, failed } = await runAction(process.env);
    console.log(output);
    if (failed) process.exitCode = 1;
  } catch (err) {
    console.error(`::error::${err.message}`);
    process.exitCode = 2;
  }
}
