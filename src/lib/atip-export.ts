import "server-only";
import { deflateRawSync, inflateRawSync } from "node:zlib";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { type AnnualPlan, type CalendarProposal, planGroups } from "./annual-plan";

function unzip(data: Buffer) {
  const files = new Map<string, Buffer>();
  const end = data.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw new Error("Invalid template");
  let offset = data.readUInt32LE(end + 16);
  const count = data.readUInt16LE(end + 10);
  for (let i = 0; i < count; i++) {
    if (data.readUInt32LE(offset) !== 0x02014b50) throw new Error("Invalid template");
    const method = data.readUInt16LE(offset + 10);
    const size = data.readUInt32LE(offset + 20);
    const nameSize = data.readUInt16LE(offset + 28);
    const extra = data.readUInt16LE(offset + 30);
    const comment = data.readUInt16LE(offset + 32);
    const local = data.readUInt32LE(offset + 42);
    const name = data.toString("utf8", offset + 46, offset + 46 + nameSize);
    const start = local + 30 + data.readUInt16LE(local + 26) + data.readUInt16LE(local + 28);
    const content = data.subarray(start, start + size);
    files.set(name, method === 8 ? inflateRawSync(content) : Buffer.from(content));
    offset += 46 + nameSize + extra + comment;
  }
  return files;
}
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(data: Buffer) {
  let c = 0xffffffff;
  for (const byte of data) c = crcTable[(c ^ byte) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function zip(files: Map<string, Buffer>) {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;
  for (const [name, data] of files) {
    const filename = Buffer.from(name);
    const compressed = deflateRawSync(data);
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(compressed.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(filename.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6);
    central.writeUInt16LE(8, 10); central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20); central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(filename.length, 28); central.writeUInt32LE(offset, 42);
    localParts.push(local, filename, compressed); centralParts.push(central, filename);
    offset += local.length + filename.length + compressed.length;
  }
  const directory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.size, 8); end.writeUInt16LE(files.size, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, directory, end]);
}
function escapeXml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "");
}
function fillCell(cell: string, value: string) {
  let filled = false;
  const text = escapeXml(value);
  const result = cell.replace(/<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>/g, () => {
    const replacement = filled ? "<w:t></w:t>" : '<w:t xml:space="preserve">' + text + "</w:t>";
    filled = true;
    return replacement;
  });
  return filled ? result : result.replace("</w:p>", '<w:r><w:t xml:space="preserve">' + text + "</w:t></w:r></w:p>");
}
export async function exportAtip(plan: AnnualPlan) {
  const files = unzip(await readFile(path.join(process.cwd(), "src/assets/atip-template.docx")));
  let xml = files.get("word/document.xml")!.toString("utf8");
  xml = xml.replace(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g, paragraph => {
    const texts = [...paragraph.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)];
    const joined = texts.map(t => t[1]).join("");
    if (!joined.includes("CY 2026")) return paragraph;
    let first = true;
    return paragraph.replace(/<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>/g, () => {
      const result = first ? '<w:t xml:space="preserve">' + joined.replace("CY 2026", "CY " + plan.year) + "</w:t>" : "<w:t></w:t>";
      first = false; return result;
    });
  });
  let section = 0;
  xml = xml.replace(/<w:tbl(?:\s[^>]*)?>[\s\S]*?<\/w:tbl>/g, table => {
    const group = planGroups[section++];
    if (!group) return table;
    const rows = [...table.matchAll(/<w:tr(?:\s[^>]*)?>[\s\S]*?<\/w:tr>/g)];
    if (rows.length < 3) return table;
    const prototype = rows[2][0];
    const entries = plan.interventions.filter(i => i.group === group);
    const result = entries.map((item, index) => {
      const schedule = [item.schedule, item.duration, item.mode].filter(Boolean).join(" · ");
      const values = [String(index + 1), item.title, item.type, item.provider, item.participants, String(item.inHouse), String(item.atip), schedule];
      let column = 0;
      return prototype.replace(/<w:tc(?:\s[^>]*)?>[\s\S]*?<\/w:tc>/g, cell => fillCell(cell, values[column++] ?? ""));
    }).join("");
    const start = rows[2].index!;
    const last = rows[rows.length - 1];
    return table.slice(0, start) + (result || prototype) + table.slice(last.index! + last[0].length);
  });
  files.set("word/document.xml", Buffer.from(xml));
  return zip(files);
}

export async function exportCalendar(year: number, proposals: CalendarProposal[]) {
  const files = unzip(await readFile(path.join(process.cwd(), "src/assets/calendar-template.docx")));
  let xml = files.get("word/document.xml")!.toString("utf8");
  const paragraphs = [...xml.matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)];
  const paragraphText = (p: string) => [...p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map(m => m[1]).join("");
  const first = paragraphs.find(p => paragraphText(p[0]).includes("INDICATIVE L&D CALENDAR FOR THE MONTH") ||
    paragraphText(p[0]).includes("INDICATIVE L&amp;D CALENDAR FOR THE MONTH"));
  if (first) {
    const following = xml.slice(first.index);
    const table = /<w:tbl(?:\s[^>]*)?>[\s\S]*?<\/w:tbl>/.exec(following);
    if (table) xml = xml.slice(0, first.index) + following.slice(table.index + table[0].length);
  }
  xml = xml.replace(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g, paragraph => {
    const joined = paragraphText(paragraph);
    if (!joined.includes("INDICATIVE L&amp;D CALENDAR FOR CALENDAR YEAR")) return paragraph;
    let firstText = true;
    return paragraph.replace(/<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>/g, () => {
      const result = firstText ? '<w:t xml:space="preserve">' + joined.replace(/\d{4}$/, String(year)) + "</w:t>" : "<w:t></w:t>";
      firstText = false; return result;
    });
  });
  let tableIndex = 0;
  xml = xml.replace(/<w:tbl(?:\s[^>]*)?>[\s\S]*?<\/w:tbl>/g, table => {
    if (tableIndex++ !== 0) return table;
    const rows = [...table.matchAll(/<w:tr(?:\s[^>]*)?>[\s\S]*?<\/w:tr>/g)];
    if (rows.length < 2) return table;
    const prototype = rows[1][0];
    const result = proposals.map(p => {
      const values = [p.priority, p.title, p.objectives, p.participants, String(p.count), p.schedule, p.duration, p.mode, p.provider, String(p.budget)];
      let column = 0;
      return prototype.replace(/<w:tc(?:\s[^>]*)?>[\s\S]*?<\/w:tc>/g, cell => fillCell(cell, values[column++] ?? ""));
    }).join("");
    const last = rows[rows.length - 1];
    return table.slice(0, rows[1].index) + (result || prototype) + table.slice(last.index! + last[0].length);
  });
  files.set("word/document.xml", Buffer.from(xml));
  return zip(files);
}
