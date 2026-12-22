/** Reads MT4 and MT5 statements (HTML) and CSV files into trades. */

export interface ParsedTrade {
  symbol: string; type: 'Long' | 'Short'
  entry_time: string; exit_time: string
  entry_price: number; exit_price: number
  quantity: number; lots: number
  /** What the account gained or lost, after commission and swap. */
  profit_loss: number; commission?: number; swap?: number; notes?: string
  _key: string
}

export interface ParseResult {
  trades: ParsedTrade[]; errors: string[]; source: 'mt5' | 'csv'
}

import { getSymbolMultiplier } from './forexUtils'
import { pairDeals, type Deal } from './dealPairing'

// ── DOMParser-based HTML table extractor ────────────────────────────────────────

/** Returns array-of-tables, each being array-of-rows, each being array-of-cell-texts */
function extractTables(html: string): string[][][] {
  if (typeof window === 'undefined') {
    return []; // Safe fallback for SSR
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const tableElements = doc.querySelectorAll('table');
  const tables: string[][][] = [];

  tableElements.forEach((table) => {
    const rows: string[][] = [];
    const rowElements = table.querySelectorAll('tr');
    rowElements.forEach((row) => {
      const cells: string[] = [];
      const cellElements = row.querySelectorAll('td, th');
      cellElements.forEach((cell) => {
        if (cell.classList.contains('hidden')) {
          return;
        }
        cells.push((cell.textContent || '').trim());
      });
      if (cells.length > 0) {
        rows.push(cells);
      }
    });
    if (rows.length > 0) {
      tables.push(rows);
    }
  });

  return tables;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function parseNum(s: string, decimalComma = false): number {
  if (!s) return 0
  // "(1,250.00)" is how accounts write a loss, and some exports use a real minus sign.
  const negative = /\(.*\)/.test(s) || /^[^\d]*[-\u2212]/.test(s)
  let digits = s.replace(/[^\d.,]/g, '')
  const comma = digits.lastIndexOf(','), dot = digits.lastIndexOf('.')
  if (comma > dot && (decimalComma || dot >= 0 || !/,\d{3}$/.test(digits))) digits = digits.replace(/\./g, '').replace(',', '.')
  else digits = digits.replace(/,/g, '')
  const n = parseFloat(digits) || 0
  return negative ? -n : n
}

/**
 * Which clock the times in a file are on.
 * 'broker': the clock most MetaTrader brokers use, GMT+2 in winter and GMT+3 in US summer time.
 * 'local': this computer's time zone. A number: a fixed offset from GMT in hours.
 */
export type FileClock = 'broker' | 'local' | number

const HOUR = 3_600_000

/** Broker servers sit 7 hours ahead of New York, so their day ends when New York closes. */
function brokerOffsetHoursAt(wallClockMs: number): number {
  const year = new Date(wallClockMs).getUTCFullYear()
  const sunday = (month: number, nth: number) => {
    const first = new Date(Date.UTC(year, month, 1)).getUTCDay()
    return Date.UTC(year, month, 1 + ((7 - first) % 7) + (nth - 1) * 7)
  }
  // US clocks change at 02:00 New York, which is 09:00 on the server.
  const start = sunday(2, 2) + 9 * HOUR
  const end = sunday(10, 1) + 9 * HOUR
  return wallClockMs >= start && wallClockMs < end ? 3 : 2
}

/** Reads "2026.12.18 09:15:00", "18/12/2026 09:15", "2026-12-18T09:15:00Z". Empty when it is not a date. */
export function readFileDate(text: string, clock: FileClock, dayFirst = false): string {
  const s = text.trim()
  if (!s) return ''
  // A time that carries its own zone needs no help.
  if (/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
    const d = new Date(s)
    return Number.isNaN(d.getTime()) ? '' : d.toISOString()
  }
  const m = s.match(/^(\d{1,4})[./-](\d{1,2})[./-](\d{1,4})(?:[T,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?\s*([AP]M)?)?/i)
  if (!m) return ''
  let year: number, month: number, day: number
  if (m[1].length === 4) { year = +m[1]; month = +m[2]; day = +m[3] }
  else {
    year = +m[3]
    if (year < 100) year += 2000
    // Dots are only used day first. Slashes depend on the country, so the caller checks the whole file.
    const dayComesFirst = dayFirst || s.includes('.') && !s.includes('/') || +m[1] > 12
    day = dayComesFirst ? +m[1] : +m[2]
    month = dayComesFirst ? +m[2] : +m[1]
  }
  let hour = +(m[4] ?? 0)
  if (/pm/i.test(m[7] ?? '') && hour < 12) hour += 12
  if (/am/i.test(m[7] ?? '') && hour === 12) hour = 0
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1990) return ''
  const minute = +(m[5] ?? 0), second = +(m[6] ?? 0)
  if (clock === 'local') return new Date(year, month - 1, day, hour, minute, second).toISOString()
  const wall = Date.UTC(year, month - 1, day, hour, minute, second)
  return new Date(wall - (clock === 'broker' ? brokerOffsetHoursAt(wall) : clock) * HOUR).toISOString()
}

function makeKey(symbol: string, t: string, lots: number) {
  return `${symbol}|${t}|${lots}`
}

/** All indices where header matches any of the patterns */
function allCols(headers: string[], ...pats: string[]): number[] {
  return headers.reduce<number[]>((a, h, i) => {
    if (pats.some(p => h.includes(p))) a.push(i)
    return a
  }, [])
}

function firstCol(headers: string[], ...pats: string[]): number {
  return allCols(headers, ...pats)[0] ?? -1
}

function isJunk(sym: string): boolean {
  if (!sym || sym.length < 2) return true
  if (/^(BALANCE|DEPOSIT|WITHDRAWAL|CREDIT|TOTAL|SUBTOTAL|GROSS|EXPECTED|SHARPE|FACTOR)/i.test(sym)) return true
  if (/[:()]/.test(sym) && !/^[A-Z0-9]{2,10}[.\-_A-Z0-9]*$/i.test(sym)) return true
  if (/^\d[\d.()\s%,]+$/.test(sym)) return true
  return false
}

// ── Positions table parser ────────────────────────────────────────────────────
// MT5 header: Time|Position|Symbol|Type|Volume|Price|S/L|T/P|Time|Price|Commission|Swap|Profit
// "Time" and "Price" appear TWICE → use first/second occurrence

export function parsePositions(rows: string[][], clock: FileClock = 0): ParsedTrade[] {
  // The header names the symbol (MT4 says "Item") and the profit. Rows above it hold the account details.
  const hdrIdx = rows.findIndex(r => {
    const cells = r.map(c => c.toLowerCase())
    return cells.length >= 5 && cells.some(c => c.includes('profit')) && cells.some(c => /^(symbol|instrument|item)$/.test(c))
  })
  if (hdrIdx < 0) return []
  const headers = rows[hdrIdx].map(h => h.toLowerCase())

  // Must be a positions table (not deals)
  const hasSymbol  = firstCol(headers, 'symbol', 'instrument', 'item') >= 0
  const hasProfit  = firstCol(headers, 'profit') >= 0
  const hasPosition = firstCol(headers, 'position') >= 0
  const hasDeal    = headers.some(h => h === 'deal')
  const hasDir     = firstCol(headers, 'direction') >= 0
  if (!hasSymbol || !hasProfit) return []
  if (hasDeal || (hasDir && !hasPosition)) return []  // it's a deals table

  const timeCols  = allCols(headers, 'time')
  const priceCols = allCols(headers, 'price')

  const idx = {
    sym:    firstCol(headers, 'symbol', 'instrument', 'item'),
    type:   firstCol(headers, 'type', 'direction', 'side'),
    vol:    firstCol(headers, 'volume', 'lots', 'size', 'qty'),
    openT:  timeCols[0]  ?? -1,   // first "time"  = open
    closeT: timeCols[1]  ?? -1,   // second "time" = close
    openP:  priceCols[0] ?? -1,   // first "price" = open
    closeP: priceCols[1] ?? -1,   // second "price" = close
    comm:   firstCol(headers, 'commission', 'fee'),
    swap:   firstCol(headers, 'swap'),
    profit: allCols(headers, 'profit').slice(-1)[0] ?? -1,  // last "profit" col
  }

  const results: ParsedTrade[] = []
  for (let i = hdrIdx + 1; i < rows.length; i++) {
    const r = rows[i]
    if (!r || r.length === 0) continue

    const firstCell = (r[0] ?? '').trim()
    if (/^(Positions|Orders|Deals|Results|Equity|Summary|Working Orders|Open Trades|Trades)\b/i.test(firstCell)) {
      break
    }

    const sym = (r[idx.sym] ?? '').toUpperCase().trim()
    if (isJunk(sym)) continue

    const rawType = (r[idx.type] ?? '').toLowerCase()
    // Deposits, credits and cancelled pending orders are not trades.
    if (idx.type >= 0 && !/^(buy|sell|long|short)$/.test(rawType.trim())) continue
    const type: 'Long' | 'Short' = /sell|short/.test(rawType) ? 'Short' : 'Long'
    const lots   = idx.vol    >= 0 ? parseNum(r[idx.vol])   : 0.01
    const entryT = readFileDate(r[idx.openT] ?? '', clock)
    const exitT  = readFileDate(r[idx.closeT] ?? '', clock)
    // No closing time means the position is still open.
    if (!entryT || !exitT) continue
    const entryP = idx.openP  >= 0 ? parseNum(r[idx.openP])  : 0
    const exitP  = idx.closeP >= 0 ? parseNum(r[idx.closeP]) : 0
    const profit = idx.profit >= 0 ? parseNum(r[idx.profit]) : 0
    const comm   = idx.comm   >= 0 ? parseNum(r[idx.comm])   : 0
    const swap   = idx.swap   >= 0 ? parseNum(r[idx.swap])   : 0

    results.push({
      symbol: sym, type,
      entry_time: entryT, exit_time: exitT,
      entry_price: entryP, exit_price: exitP,
      quantity: lots * getSymbolMultiplier(sym), lots,
      profit_loss: Number((profit + comm + swap).toFixed(2)), commission: comm, swap,
      _key: makeKey(sym, entryT, lots),
    })
  }
  return results
}

// ── Deals table parser (statements without a positions table, e.g. tester reports) ──
// MT5 header: Time|Deal|Symbol|Type|Direction|Volume|Price|Order|Commission|Fee|Swap|Profit|Balance|Comment

export function parseDeals(rows: string[][], clock: FileClock = 0): ParsedTrade[] {
  const hdrIdx = rows.findIndex(r => {
    const cells = r.map(c => c.toLowerCase())
    return cells.includes('symbol') && cells.some(c => c === 'direction' || c === 'entry')
  })
  if (hdrIdx < 0) return []
  const headers = rows[hdrIdx].map(h => h.toLowerCase())

  const idx = {
    sym:    firstCol(headers, 'symbol', 'instrument'),
    type:   headers.findIndex(h => h === 'type' || h === 'side'),
    dir:    firstCol(headers, 'direction', 'entry'),
    pos:    firstCol(headers, 'position'),
    time:   firstCol(headers, 'time', 'date'),
    vol:    firstCol(headers, 'volume', 'lots', 'size'),
    price:  firstCol(headers, 'price'),
    profit: allCols(headers, 'profit').slice(-1)[0] ?? -1,
    comm:   firstCol(headers, 'commission'),
    fee:    headers.findIndex(h => h === 'fee'),
    swap:   firstCol(headers, 'swap'),
  }
  if (idx.sym < 0 || idx.dir < 0 || idx.type < 0) return []

  const cell = (row: string[], i: number) => (i >= 0 ? row[i] ?? '' : '')
  const deals: Deal[] = []

  for (const r of rows.slice(hdrIdx + 1)) {
    if (!r || r.length === 0) continue
    if (r.length <= 2 && /^(Positions|Orders|Deals|Results|Equity|Summary|Working|Trades)/i.test((r[0] ?? '').trim())) break

    const symbol = cell(r, idx.sym).toUpperCase().trim()
    if (isJunk(symbol)) continue
    const side = cell(r, idx.type).toLowerCase()
    const direction = cell(r, idx.dir).toLowerCase().trim()
    if (!/buy|sell/.test(side) || !/^(in|out)/.test(direction)) continue
    const time = readFileDate(cell(r, idx.time), clock)
    if (!time) continue

    deals.push({
      positionId: cell(r, idx.pos) || undefined,
      symbol,
      side: side.includes('sell') ? 'sell' : 'buy',
      entry: direction.startsWith('out') ? 'out' : 'in',
      time,
      price: parseNum(cell(r, idx.price)),
      volume: parseNum(cell(r, idx.vol)),
      profit: parseNum(cell(r, idx.profit)),
      commission: parseNum(cell(r, idx.comm)) + parseNum(cell(r, idx.fee)),
      swap: parseNum(cell(r, idx.swap)),
    })
  }

  return pairDeals(deals).map(t => ({
    ...t,
    quantity: t.lots * getSymbolMultiplier(t.symbol),
    _key: makeKey(t.symbol, t.entry_time, t.lots),
  }))
}

// ── Main MT5 Parser ───────────────────────────────────────────────────────────

export function parseMT5Html(html: string, clock: FileClock = 0): ParseResult {
  const errors: string[] = []
  try {
    const cleanHtml = html.replace(/^\uFEFF/, '').replace(/\u0000/g, '')
    const tables = extractTables(cleanHtml)

    if (tables.length === 0) {
      errors.push('This page has no tables, so it is not a MetaTrader statement.')
      return { trades: [], errors, source: 'mt5' }
    }

    // Try positions table first (closed trade summaries)
    for (const table of tables) {
      const trades = parsePositions(table, clock)
      if (trades.length > 0) return { trades, errors, source: 'mt5' }
    }

    // Fallback: reconstruct from deals
    for (const table of tables) {
      const trades = parseDeals(table, clock)
      if (trades.length > 0) return { trades, errors, source: 'mt5' }
    }

    errors.push('No closed trades found in this statement. Check that the history period covers the days you traded.')
  } catch (e: unknown) {
    console.error('Statement import failed', e)
    errors.push('This file could not be read. Save the statement again and try once more.')
  }
  return { trades: [], errors, source: 'mt5' }
}

// ── CSV ───────────────────────────────────────────────────────────────────────

/** For each thing we store, the column it comes from. Empty: the file does not have it. */
export interface CsvColumnMapping {
  symbol: string; type: string; entry_time: string; exit_time: string
  entry_price: string; exit_price: string; lots: string; profit_loss: string; costs: string
}

export type CsvField = keyof CsvColumnMapping

/** A trade is not a trade without these. */
export const REQUIRED_CSV_FIELDS: CsvField[] = ['symbol', 'entry_time', 'profit_loss']

/** Column names brokers and journals use, best match first. Compared without spaces, signs and case. */
const COLUMN_NAMES: Record<CsvField, string[]> = {
  symbol: ['symbol', 'instrument', 'item', 'market', 'ticker', 'pair', 'contract', 'asset'],
  type: ['side', 'direction', 'tradeside', 'openingdirection', 'type', 'action', 'buysell', 'longshort', 'position'],
  entry_time: ['entrytime', 'opentime', 'openingtime', 'timeopened', 'opened', 'opendate', 'entrydate', 'openingtimeutc', 'boughttimestamp', 'enteredat', 'entry', 'date', 'time', 'datetime'],
  exit_time: ['exittime', 'closetime', 'closingtime', 'timeclosed', 'closed', 'closedate', 'exitdate', 'soldtimestamp', 'exitedat'],
  entry_price: ['entryprice', 'openprice', 'avgentryprice', 'averageentryprice', 'openingprice', 'entry', 'buyprice', 'priceopen'],
  exit_price: ['exitprice', 'closeprice', 'avgexitprice', 'averageexitprice', 'closingprice', 'exit', 'sellprice', 'priceclose'],
  lots: ['lots', 'volumelots', 'lot', 'volume', 'closingquantity', 'quantity', 'qty', 'size', 'contracts', 'amount'],
  profit_loss: ['netprofit', 'netpnl', 'netpl', 'netresult', 'profitloss', 'pnl', 'pl', 'realizedpnl', 'realizedpl', 'profit', 'net', 'result', 'grossprofit', 'plopen'],
  costs: ['commission', 'commissions', 'fees', 'fee', 'costs'],
}

const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Matches the file's columns to ours. What it can't match stays empty. */
export function guessCsvMapping(headers: string[]): CsvColumnMapping {
  const taken = new Set<string>()
  const find = (field: CsvField): string => {
    for (const name of COLUMN_NAMES[field]) {
      // "Opening time (UTC+3)" still starts with "openingtime". Short names must match in full.
      const header = headers.find(h => !taken.has(h) && plain(h) === name)
        ?? headers.find(h => !taken.has(h) && name.length > 8 && plain(h).startsWith(name))
      if (header) { taken.add(header); return header }
    }
    return ''
  }
  // Times and prices first: "Entry" may be either, and the exact names settle it.
  return {
    entry_price: find('entry_price'), exit_price: find('exit_price'),
    entry_time: find('entry_time'), exit_time: find('exit_time'),
    symbol: find('symbol'), type: find('type'), lots: find('lots'),
    profit_loss: find('profit_loss'), costs: find('costs'),
  }
}

/** Splits CSV text into rows of cells. Quoted cells may hold commas, line breaks and doubled quotes. */
export function readCsvRows(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '')
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? ''
  const count = (c: string) => firstLine.split(c).length
  const delim = [';', '\t', ','].reduce((best, c) => (count(c) > count(best) ? c : best), ',')

  const rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false
  const endRow = () => { row.push(cell.trim()); cell = ''; if (row.some(c => c)) rows.push(row); row = [] }
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (clean[i + 1] === '"') { cell += '"'; i++ }
      else quoted = false
    } else if (c === '"') quoted = true
    else if (c === delim) { row.push(cell.trim()); cell = '' }
    else if (c === '\n') endRow()
    else if (c !== '\r') cell += c
  }
  if (cell || row.length) endRow()
  return rows
}

export function parseCsv(rows: string[][], mapping: CsvColumnMapping, clock: FileClock = 'local'): ParseResult {
  const errors: string[] = []
  const trades: ParsedTrade[] = []
  if (rows.length < 2) return { trades, errors: ['This file has no rows under its header.'], source: 'csv' }

  const [headers, ...body] = rows
  const col = (field: CsvField) => (mapping[field] ? headers.indexOf(mapping[field]) : -1)
  const idx = Object.fromEntries((Object.keys(COLUMN_NAMES) as CsvField[]).map(f => [f, col(f)])) as Record<CsvField, number>
  if (REQUIRED_CSV_FIELDS.some(f => idx[f] < 0)) return { trades, errors, source: 'csv' }

  // 18/12/2026 or 12/18/2026: one day above 12 anywhere in the file tells which.
  const dayFirst = body.some(r => Number(r[idx.entry_time]?.match(/^(\d{1,2})\//)?.[1]) > 12)
  // "1,08512" next to no "1.08512" means the file writes decimals with a comma, so "150,123" does too.
  const cellsWith = (pattern: RegExp) => body.some(r => r.some(c => pattern.test(c)))
  const decimalComma = cellsWith(/^-?\d+,(\d{1,2}|\d{4,})$/) && !cellsWith(/^-?\d+\.\d+$/)
  const num = (text: string) => parseNum(text, decimalComma)
  let unreadable = 0

  for (const cells of body) {
    const get = (f: CsvField) => (idx[f] >= 0 ? cells[idx[f]] ?? '' : '')
    const symbol = get('symbol').toUpperCase().trim()
    if (!symbol || isJunk(symbol)) continue
    let entryTime = readFileDate(get('entry_time'), clock, dayFirst)
    if (!entryTime || !/\d/.test(get('profit_loss'))) { unreadable++; continue }
    let exitTime = readFileDate(get('exit_time'), clock, dayFirst) || entryTime
    const lots = Math.abs(num(get('lots')))
    const side = get('type').toLowerCase()
    let entryPrice = num(get('entry_price')), exitPrice = num(get('exit_price'))
    // Futures exports list the buy and the sell. A sell that came first was a short.
    const soldFirst = exitTime < entryTime
    if (soldFirst) {
      [entryTime, exitTime] = [exitTime, entryTime];
      [entryPrice, exitPrice] = [exitPrice, entryPrice]
    }
    const result = num(get('profit_loss'))
    // Without a side, the prices and the result say which way the trade went.
    const short = soldFirst || (side ? /sell|short|^s$/.test(side) : entryPrice > 0 && exitPrice > 0 && (exitPrice - entryPrice) * result < 0)
    // Costs are kept for the record. They only change the result when the file's result is before costs.
    const costs = -Math.abs(num(get('costs')))
    const beforeCosts = /gross/.test(plain(mapping.profit_loss))
    trades.push({
      symbol, type: short ? 'Short' : 'Long',
      entry_time: entryTime, exit_time: exitTime,
      entry_price: entryPrice, exit_price: exitPrice,
      lots, quantity: lots * getSymbolMultiplier(symbol),
      profit_loss: Number((beforeCosts ? result + costs : result).toFixed(2)),
      commission: costs || 0,
      _key: makeKey(symbol, entryTime, lots),
    })
  }
  if (unreadable) errors.push(`${unreadable} ${unreadable === 1 ? 'row was' : 'rows were'} left out: no readable date or result.`)
  if (!trades.length && !unreadable) errors.push('No trades found in this file.')
  return { trades, errors, source: 'csv' }
}
