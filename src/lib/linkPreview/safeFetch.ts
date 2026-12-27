import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net, { type LookupFunction } from "node:net";
import zlib from "node:zlib";

const blocked = new net.BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const) {
  blocked.addSubnet(address, prefix, "ipv4");
}
// IPv6 は、公開用の 2000::/3 だけを許す。その中でも IPv4 を埋め込めるものと文書用は除く
const publicV6 = new net.BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");
blocked.addSubnet("2001::", 23, "ipv6");
blocked.addSubnet("2001:db8::", 32, "ipv6");
blocked.addSubnet("2002::", 16, "ipv6");

export function isPublicAddress(address: string): boolean {
  if (net.isIPv4(address)) return !blocked.check(address, "ipv4");
  return net.isIPv6(address) && publicV6.check(address, "ipv6") && !blocked.check(address, "ipv6");
}

/** 名前を引いた結果をたしかめ、その番号にそのままつなぐ（確認のあとで行き先を差し替えられないように） */
const publicLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 0);
    if (!addresses.length || addresses.some((a) => !isPublicAddress(a.address))) {
      return callback(new Error("blocked address"), "", 0);
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

export function isAllowedUrl(url: URL): boolean {
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  if (url.port || url.username || url.password) return false;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  return net.isIP(host) ? isPublicAddress(host) : host.includes(".");
}

type Options = { accept: string; maxBytes: number; signal: AbortSignal; stopAt?: string };
export type Fetched = { url: string; contentType: string; body: Buffer };

function requestOnce(url: URL, options: Options): Promise<Fetched | { redirect: string }> {
  return new Promise((resolve, reject) => {
    const req = (url.protocol === "https:" ? https : http).get(
      url,
      {
        lookup: publicLookup,
        signal: options.signal,
        headers: {
          accept: options.accept,
          "accept-encoding": "gzip, deflate, br",
          "accept-language": "ja,en;q=0.8",
          "user-agent": "Mozilla/5.0 (compatible; LinkPreviewBot/1.0)",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.destroy();
          return resolve({ redirect: res.headers.location });
        }
        if (status !== 200) {
          res.destroy();
          return reject(new Error(`status ${status}`));
        }
        const encoding = res.headers["content-encoding"];
        const stream =
          encoding === "gzip" || encoding === "deflate"
            ? res.pipe(zlib.createUnzip())
            : encoding === "br"
              ? res.pipe(zlib.createBrotliDecompress())
              : res;
        const chunks: Buffer[] = [];
        let size = 0;
        const finish = () =>
          resolve({ url: url.href, contentType: res.headers["content-type"] ?? "", body: Buffer.concat(chunks) });
        stream.on("data", (chunk: Buffer) => {
          chunks.push(chunk);
          size += chunk.length;
          // HTML は <head> だけ読めればよい。画像は大きすぎたらあきらめる
          const done = options.stopAt && chunk.includes(options.stopAt);
          if (!done && size <= options.maxBytes) return;
          if (options.stopAt) finish();
          else reject(new Error("too large"));
          res.destroy();
        });
        stream.on("end", finish);
        stream.on("error", reject);
        res.on("error", reject);
      },
    );
    req.on("error", reject);
  });
}

/** 利用者が貼った URL を読む。社内や自分自身のネットワークには、転送された先もふくめてつながない */
export async function safeFetch(target: string, options: Options): Promise<Fetched> {
  let url = new URL(target);
  for (let hop = 0; hop < 5; hop++) {
    if (!isAllowedUrl(url)) throw new Error("blocked url");
    const result = await requestOnce(url, options);
    if (!("redirect" in result)) return result;
    url = new URL(result.redirect, url);
  }
  throw new Error("too many redirects");
}
