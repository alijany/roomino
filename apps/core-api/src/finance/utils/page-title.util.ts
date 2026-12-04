import { lookup } from 'node:dns';
import { IncomingMessage, request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { BlockList, LookupFunction, isIP } from 'node:net';

/**
 * The address comes from a user and is fetched by the server, so it must never
 * reach the server itself or the network around it.
 */
const PRIVATE_V4 = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 3],
] as const) {
  PRIVATE_V4.addSubnet(network, prefix);
}

/** For IPv6 only global unicast is let through. */
const isPublic = (address: string) =>
  isIP(address) === 4
    ? !PRIVATE_V4.check(address)
    : /^[23][0-9a-f]{3}:/i.test(address);

/** Checked at connection time, so a name cannot change its mind in between. */
const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, '', 4);
    if (!addresses.every((a) => isPublic(a.address))) {
      return callback(new Error('private address'), '', 4);
    }
    if (options.all) return (callback as any)(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

const MAX_BYTES = 512 * 1024;

function get(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
  const host = url.hostname.replace(/^\[|\]$/g, '');
  // A literal address is connected to without a lookup.
  if (!['http:', 'https:'].includes(url.protocol) || url.port) {
    return Promise.reject(new Error('not a web page'));
  }
  if (isIP(host) && !isPublic(host)) {
    return Promise.reject(new Error('private address'));
  }

  const send = url.protocol === 'https:' ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    send(
      url,
      {
        signal,
        lookup: publicLookup,
        headers: {
          'user-agent': 'Mozilla/5.0 (compatible; LinkPreview/1.0)',
          accept: 'text/html',
          'accept-encoding': 'identity',
        },
      },
      resolve,
    )
      .on('error', reject)
      .end();
  });
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  zwnj: '‌',
};

const decodeEntities = (text: string) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? whole;
    const code =
      name[1].toLowerCase() === 'x'
        ? parseInt(name.slice(2), 16)
        : Number(name.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });

function decodePage(body: Buffer, contentType: string) {
  const charset = /charset=["']?([\w-]+)/i.exec(
    `${contentType} ${body.toString('latin1', 0, 4096)}`,
  )?.[1];
  let html: string;
  try {
    html = new TextDecoder(charset ?? 'utf-8').decode(body);
  } catch {
    html = body.toString('utf8');
  }

  return html;
}

const clean = (text?: string) =>
  text && decodeEntities(text).replace(/\s+/g, ' ').trim();

/** The content of a <meta> named by `property` or `name`, in either order. */
function meta(html: string, key: string) {
  for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
    if (new RegExp(`(property|name)=["']${key}["']`, 'i').test(tag)) {
      return clean(/content=(["'])(.*?)\1/i.exec(tag)?.[2]);
    }
  }
}

/** What sets a site's name apart in a title: «page | Site», «Site - slogan». */
const SEPARATORS = /\s*[|｜]\s*|\s+[-–—·•»«/]+\s+|\s*::\s*|:\s+|،\s+/;

/**
 * The site's own name: as the page declares it, else the part of its title
 * that matches the domain, else the shorter of its two ends.
 */
function siteName(html: string, host: string) {
  // A declared name often carries a slogan too, so it is read like a title.
  const title =
    meta(html, 'og:site_name') ||
    meta(html, 'application-name') ||
    clean(/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1]);
  if (!title) return undefined;
  const parts = title.split(SEPARATORS).filter(Boolean);
  const labels = host.toLowerCase().split('.').slice(0, -1);

  return (
    parts.find((part) =>
      labels.includes(part.toLowerCase().replace(/\s+/g, '')),
    ) ??
    // A name is shorter than a page's heading or a slogan.
    [parts.at(-1), parts[0]].sort((x, y) => x!.length - y!.length)[0]
  );
}

/** The name of the site behind a link; nothing if it cannot be told. */
export async function linkSiteName(link: string): Promise<string | undefined> {
  const signal = AbortSignal.timeout(4000);

  try {
    let url = new URL(link);

    for (let hop = 0; hop < 4; hop++) {
      const response = await get(url, signal);
      const { statusCode = 0, headers } = response;

      if (statusCode >= 300 && statusCode < 400 && headers.location) {
        response.destroy();
        url = new URL(headers.location, url);
        continue;
      }

      const type = headers['content-type'] ?? '';
      // An error page's title says nothing about the payment.
      if (statusCode !== 200 || !type.includes('text/html')) {
        response.destroy();
        return undefined;
      }

      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of response) {
        chunks.push(chunk as Buffer);
        size += (chunk as Buffer).length;
        const read = Buffer.concat(chunks);
        if (size >= MAX_BYTES || read.includes('</head>')) break;
      }

      const html = decodePage(Buffer.concat(chunks), type);
      return siteName(html, url.hostname)?.slice(0, 200) || undefined;
    }
  } catch {
    // Unreachable, refused or too slow: the caller has its own fallback.
  }

  return undefined;
}
