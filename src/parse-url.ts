import {check} from '@augment-vir/assert';
import {
    addPrefix,
    removePrefix,
    removeSuffix,
    safeSplit,
    splitIncludeSplit,
    type SelectFrom,
} from '@augment-vir/common';
import {searchParamsToObject} from './search-params.js';
import {codeValue, type UrlOptions} from './url-options.js';
import {type UrlParts} from './url-parts.js';

/**
 * Schemes that browsers treat as "special": within these, a backslash is equivalent to a forward
 * slash in the scheme, authority, and path (but not the query or fragment).
 */
const specialSchemes = [
    'ftp',
    'file',
    'http',
    'https',
    'ws',
    'wss',
];

/**
 * Combined the needed URL parts into a URL's full href.
 *
 * @category Internal
 */
export function createHref({
    hash,
    hostname,
    password,
    pathname,
    port,
    protocol,
    search,
    username,
}: Readonly<
    SelectFrom<
        UrlParts,
        {
            protocol: true;
            username: true;
            password: true;
            hostname: true;
            port: true;
            hash: true;
            pathname: true;
            search: true;
        }
    >
>): string {
    return [
        protocol ? protocol + '://' : '',
        encodeURIComponent(username),
        password ? ':' + encodeURIComponent(password) : '',
        username || password ? '@' : '',
        createHost({
            hostname,
            port,
        }),
        createFullPath({
            hash,
            pathname,
            search,
        }),
    ].join('');
}

/**
 * Split `pathname` into `paths`.
 *
 * @category Internal
 */
export function createPaths({pathname}: Readonly<SelectFrom<UrlParts, {pathname: true}>>) {
    const relativePath = removePrefix({
        value: pathname,
        prefix: '/',
    });
    return relativePath ? relativePath.split('/') : [];
}

/**
 * Combined the needed URL parts into a URL's `fullPath`.
 *
 * @category Internal
 */
export function createFullPath({
    hash,
    pathname,
    search,
}: Readonly<SelectFrom<UrlParts, {hash: true; pathname: true; search: true}>>) {
    return [
        addPrefix({
            value: pathname,
            prefix: '/',
        }),
        search
            ? addPrefix({
                  value: search,
                  prefix: '?',
              })
            : '',
        hash
            ? addPrefix({
                  value: hash,
                  prefix: '#',
              })
            : '',
    ].join('');
}

/**
 * Combined the needed URL parts into a URL host.
 *
 * @category Internal
 */
export function createHost({
    hostname,
    port,
}: Readonly<SelectFrom<UrlParts, {hostname: true; port: true}>>): string {
    return [
        hostname,
        port ? ':' + port : '',
    ].join('');
}

/**
 * Split `hostname` into its dot-separated domains.
 *
 * @category Internal
 */
export function createDomains({hostname}: Readonly<SelectFrom<UrlParts, {hostname: true}>>) {
    return hostname ? hostname.split('.') : [];
}

/**
 * Combined the needed URL parts into a URL origin.
 *
 * @category Internal
 */
export function createOrigin({
    hostname,
    port,
    protocol,
}: Readonly<SelectFrom<UrlParts, {hostname: true; port: true; protocol: true}>>): string {
    return [
        protocol,
        createHost({
            hostname,
            port,
        }),
    ]
        .filter(check.isTruthy)
        .join('://');
}

/**
 * Converts a string or `URL` instance into {@link UrlParts}.
 *
 * - Partial URLs are valid. Whatever you don't provide will be empty in the returned object.
 * - Encoding options are only applied to pathname, search, and hash url parts.
 *
 * @category Main
 * @example
 *
 * ```ts
 * import {parseUrl} from 'url-vir';
 *
 * let result = parseUrl('https://example.com:123/hello/there');
 *
 * // output
 * result = {
 *     protocol: 'https',
 *     username: '',
 *     password: '',
 *     host: 'example.com:123',
 *     hostname: 'example.com',
 *     domains: [
 *         'example',
 *         'com',
 *     ],
 *     port: '123',
 *     origin: 'https://example.com:123',
 *     pathname: '/hello/there',
 *     paths: [
 *         'hello',
 *         'there',
 *     ],
 *     search: '',
 *     searchParams: {},
 *     hash: '',
 *     fullPath: '/hello/there',
 *     href: 'https://example.com:123/hello/there',
 * };
 * ```
 *
 * @throws `URIError` If a URL part contains malformed percent-encoding while being decoded.
 */
export function parseUrl(
    url: string | URL,
    options?: Readonly<SelectFrom<UrlOptions, {encoding: true}>> | undefined,
): UrlParts {
    const urlString = check.isString(url)
        ? removePrefix({
              /**
               * Browsers strip leading and trailing C0 control characters and spaces, and every tab and
               * newline, before parsing. Without this, `' https:\\evil.test\@vendor.com'` would hide its
               * scheme and report `vendor.com` while the browser resolves `evil.test`. The lookbehind
               * keeps the trailing match linear on long runs of interior spaces.
               */
              value: url
                  // eslint-disable-next-line no-control-regex
                  .replace(/^[\u0000- ]+|(?<![\u0000- ])[\u0000- ]+$/g, '')
                  .replace(/[\t\n\r]/g, ''),
              prefix: '.',
          })
        : url.toString();

    const rawHash = urlString.replace(/^[^#]*(?:#|$)/, '');
    const hash = rawHash
        ? addPrefix({
              value: codeValue(rawHash, options),
              prefix: '#',
          })
        : '';
    /**
     * Strip from the _first_ `#`, matching how `rawHash` above extracts everything after the first
     * `#`. Stripping from the last `#` instead would leak an earlier `#...#` segment into the
     * pathname when a URL contains more than one `#`.
     */
    const hashIndex = urlString.indexOf('#');
    const withoutHash = hashIndex === -1 ? urlString : urlString.slice(0, hashIndex);

    const rawSearch = withoutHash.replace(/^[^?]*(?:\?|$)/, '');
    const search = rawSearch
        ? addPrefix({
              value: codeValue(rawSearch, options),
              prefix: '?',
          })
        : '';
    /**
     * Strip from the _first_ `?`, matching how `rawSearch` above extracts everything after the
     * first `?`. Stripping from the last `?` instead would leak the query into the pathname when a
     * query value itself contains a `?` (e.g. `?redirect=a?b`), producing a doubled `href`.
     */
    const searchIndex = withoutHash.indexOf('?');
    const withoutSearch = searchIndex === -1 ? withoutHash : withoutHash.slice(0, searchIndex);

    const leadingScheme = withoutSearch.match(/^([a-z][a-z\d+.-]*):/i)?.[1]?.toLowerCase() || '';
    /**
     * For a "special" scheme, browsers treat backslashes as forward slashes in the scheme,
     * authority, and path (the query and fragment, already removed above, are left alone). Matching
     * that prevents host confusion like `https://vendor.com\@evil.com` resolving to `evil.com`
     * instead of the browser's `vendor.com`.
     *
     * The scheme must be detected before looking for `://`: in `https:\\evil.test\@vendor.com` the
     * separator only appears once backslashes are normalized. Browsers also accept any number of
     * slashes (including none) after a special scheme other than `file`, so `https:evil.test` and
     * `https:///evil.test` both resolve to `evil.test`.
     */
    const cleanedWithoutSearch = specialSchemes.includes(leadingScheme)
        ? withoutSearch
              .replace(/\\/g, '/')
              /** A `file` url with fewer than two slashes has an empty host: `file:/etc` is `file:///etc`. */
              .replace(
                  leadingScheme === 'file' ? /^([^:]+):(?!\/\/)\/?/ : /^([^:]+):\/*/,
                  leadingScheme === 'file' ? '$1:///' : '$1://',
              )
        : /**
           * Browsers also read backslashes as slashes in protocol-relative input, so `//evil.com\@a.com`
           * goes to `evil.com`. Normalizing them keeps it parsing as a path instead of reporting `a.com`
           * as the host.
           */
          /^[\\/]{2}/.test(withoutSearch)
          ? withoutSearch.replace(/\\/g, '/')
          : withoutSearch;
    /**
     * A scheme never contains `/`, so a `://` later in the path (`//evil.com/x://a.com`) is not a
     * scheme separator.
     */
    const protocol = cleanedWithoutSearch.match(/^([^/]*):\/\//)?.[1] || '';
    const withoutProtocol = cleanedWithoutSearch
        /**
         * Strip only the scheme's `://`. A browser resolves the host from the first `://`, so a URL
         * with another `://` embedded in its path (e.g. `https://evil.com/x/https://vendor.com`)
         * navigates to `evil.com`, not the trailing host. A greedy `.*` here would strip up to the last
         * `://` and resolve the wrong host, which would let an off-host link slip past a hostname
         * allow-list.
         */
        .replace(/^[^/]*:\/\//, '')
        /**
         * Collapse every run of consecutive slashes to a single slash. This normalizes away empty path
         * segments (so `paths` never contains `''`) and keeps protocol-relative input
         * (`//example.com/path`) parsing as a path.
         */
        .replace(/\/{2,}/g, '/');
    /**
     * Userinfo (`user:pass@`) is only recognized within the authority — the part before the first
     * `/`. An `@` later in the path (e.g. `https://host.com/@handle`) is path content, not a login
     * separator, so it must not shift which host is resolved.
     */
    /** In a `file` url, a third leading slash means an empty host, so the path can't hold a login. */
    const authorityOffset =
        leadingScheme === 'file'
            ? 0
            : withoutProtocol.length - withoutProtocol.replace(/^\/*/, '').length;
    const authority = withoutProtocol.slice(authorityOffset).replace(/\/.*/s, '');
    /**
     * Split userinfo from the host at the _last_ `@` in the authority, matching the WHATWG
     * authority parser. Splitting at the first `@` instead would let
     * `https://a@vendor.com@evil.com` report `vendor.com` as the hostname while a browser resolves
     * `evil.com`, bypassing hostname allow-lists.
     */
    const loginEndIndex = authority.lastIndexOf('@');
    const hasLogin = loginEndIndex !== -1;
    const login = hasLogin ? authority.slice(0, loginEndIndex) : '';
    const withoutLogin = hasLogin
        ? withoutProtocol.slice(authorityOffset + loginEndIndex + 1)
        : withoutProtocol;
    /** The password starts after the _first_ `:`, so it may itself contain more colons. */
    const [
        rawUsername,
        ...passwordParts
    ] = safeSplit({
        value: login,
        splitter: ':',
    });
    const username = decodeURIComponent(rawUsername);
    const password = decodeURIComponent(passwordParts.join(':'));

    const hostAndPort = withoutLogin.replace(/\/.*/s, '');
    const maybePort = splitIncludeSplit(hostAndPort, ':', {
        caseSensitive: true,
    }).toReversed();
    const hasTrailingPort = !maybePort[0]?.endsWith(']') && maybePort[1] === ':';
    const trailingPort = hasTrailingPort ? maybePort[0] || '' : '';
    /**
     * Strip the trailing `:<port>` structurally by length rather than via an interpolated RegExp,
     * so untrusted port text can never act as a pattern and remove more of the authority than the
     * port itself.
     */
    const rawHostname = hasTrailingPort
        ? removeSuffix({
              value: hostAndPort,
              suffix: `:${trailingPort}`,
          })
        : hostAndPort;

    /**
     * If the hostname still contains an embedded `:<digits>` suffix, that's a "first port" baked
     * into the host string (e.g. `example.com:5432:5432`). Per the parser's contract, the first
     * port wins: strip it from the hostname and use it as the port instead.
     */
    const embeddedPort = rawHostname.endsWith(']') ? '' : rawHostname.match(/:(\d+)$/)?.[1] || '';
    const hostname = embeddedPort
        ? removeSuffix({
              value: rawHostname,
              suffix: `:${embeddedPort}`,
          })
        : rawHostname;
    const domains = createDomains({
        hostname,
    });
    const port = embeddedPort || trailingPort;
    const withoutHost = withoutLogin.replace(/^[^/]*(\/|$)/, '$1');

    const pathname = codeValue(withoutHost.replace(/^[^/]*(?:\/|$)/, '/'), options);

    const host = createHost({
        hostname,
        port,
    });

    const origin = createOrigin({
        hostname,
        port,
        protocol,
    });

    const href = createHref({
        hash,
        hostname,
        password,
        pathname,
        port,
        protocol,
        search,
        username,
    });

    const searchParams = searchParamsToObject(search);
    const paths = createPaths({
        pathname,
    });

    return {
        fullPath: createFullPath({
            hash,
            pathname,
            search,
        }),
        hash,
        host,
        hostname,
        domains,
        href,
        origin,
        password,
        pathname,
        paths,
        port,
        protocol,
        search,
        searchParams,
        username,
    };
}
