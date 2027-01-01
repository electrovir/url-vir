import {assert} from '@augment-vir/assert';
import {describe, it, itCases} from '@augment-vir/test';
import {buildUrl, type UrlOverrides} from './build-url.js';
import {parseUrl} from './parse-url.js';
import {SearchParamStrategy, UrlEncoding} from './url-options.js';
import {emptyUrlParts, type UrlParts} from './url-parts.js';
import {mockUrlParts, mockUrlString} from './url-parts.mock.js';

describe('UrlOverrides', () => {
    it('is assignable to from UrlParts', () => {
        const testAssignment: Readonly<UrlOverrides> = {} as Readonly<UrlParts>;

        assert.tsType<Readonly<UrlParts>>().matches<typeof testAssignment>();
    });
});

describe(buildUrl.name, () => {
    itCases(buildUrl, [
        {
            it: 'adds an invalid hash',
            inputs: [
                '',
                {
                    hash: 'hello',
                },
            ],
            expect: {
                ...emptyUrlParts,
                hash: '#hello',
                href: '/#hello',
                fullPath: '/#hello',
            },
        },
        {
            it: 'adds an invalid search string',
            inputs: [
                '',
                {
                    search: 'derp=hi',
                },
            ],
            expect: {
                ...emptyUrlParts,
                search: '?derp=hi',
                searchParams: {
                    derp: ['hi'],
                },
                href: '/?derp=hi',
                fullPath: '/?derp=hi',
            },
        },
        {
            it: 'adds a valid hash',
            inputs: [
                '',
                {
                    hash: '#hello',
                },
            ],
            expect: {
                ...emptyUrlParts,
                hash: '#hello',
                href: '/#hello',
                fullPath: '/#hello',
            },
        },
        {
            it: 'adds a valid search string',
            inputs: [
                '',
                {
                    search: '?derp=hi',
                },
            ],
            expect: {
                ...emptyUrlParts,
                search: '?derp=hi',
                searchParams: {
                    derp: ['hi'],
                },
                href: '/?derp=hi',
                fullPath: '/?derp=hi',
            },
        },
        {
            it: 'adds a numeric port number',
            inputs: [
                'https://example.com',
                {
                    port: 9786,
                },
            ],
            expect: {
                ...emptyUrlParts,
                host: 'example.com:9786',
                hostname: 'example.com',
                domains: [
                    'example',
                    'com',
                ],
                port: '9786',
                origin: 'https://example.com:9786',
                href: 'https://example.com:9786/',
                protocol: 'https',
            },
        },
        {
            it: 'adds a path',
            inputs: [
                'https://example.com',
                {
                    pathname: 'no-slash',
                },
            ],
            expect: {
                ...emptyUrlParts,
                host: 'example.com',
                hostname: 'example.com',
                domains: [
                    'example',
                    'com',
                ],
                origin: 'https://example.com',
                href: 'https://example.com/no-slash',
                protocol: 'https',
                pathname: '/no-slash',
                paths: ['no-slash'],
                fullPath: '/no-slash',
            },
        },
        {
            it: 'adds paths',
            inputs: [
                'https://example.com',
                {
                    paths: ['new-path'],
                },
            ],
            expect: {
                ...emptyUrlParts,
                fullPath: '/new-path',
                paths: ['new-path'],
                host: 'example.com',
                hostname: 'example.com',
                domains: [
                    'example',
                    'com',
                ],
                origin: 'https://example.com',
                href: 'https://example.com/new-path',
                protocol: 'https',
                pathname: '/new-path',
            },
        },
        {
            it: 'builds a hostname from domains',
            inputs: [
                '',
                {
                    domains: [
                        'api',
                        'staging',
                        'example',
                        'com',
                    ],
                },
            ],
            expect: {
                ...emptyUrlParts,
                domains: [
                    'api',
                    'staging',
                    'example',
                    'com',
                ],
                host: 'api.staging.example.com',
                hostname: 'api.staging.example.com',
                href: 'api.staging.example.com/',
                origin: 'api.staging.example.com',
            },
        },
        {
            it: 'adds search params',
            inputs: [
                '',
                {
                    search: {
                        derp: 'hi',
                    },
                },
            ],
            expect: {
                ...emptyUrlParts,
                search: '?derp=hi',
                searchParams: {
                    derp: ['hi'],
                },
                href: '/?derp=hi',
            },
        },
        {
            it: 'adds search params',
            inputs: [
                '',
                {
                    search: {
                        derp: 'hi',
                    },
                },
            ],
            expect: {
                ...emptyUrlParts,
                search: '?derp=hi',
                searchParams: {
                    derp: ['hi'],
                },
                href: '/?derp=hi',
            },
        },
        {
            it: 'works with a URL object input',
            inputs: [
                new URL('https://example.com'),
                {
                    search: {
                        derp: 'hi',
                    },
                },
            ],
            expect: {
                protocol: 'https',
                username: '',
                password: '',
                host: 'example.com',
                hostname: 'example.com',
                domains: [
                    'example',
                    'com',
                ],
                port: '',
                origin: 'https://example.com',
                pathname: '/',
                paths: [],
                hash: '',
                fullPath: '/',
                search: '?derp=hi',
                searchParams: {
                    derp: ['hi'],
                },
                href: 'https://example.com/?derp=hi',
            },
        },
        {
            it: 'adds search params to an existing url',
            inputs: [
                mockUrlString,
                {
                    search: {
                        derp: 'hi',
                    },
                },
            ],
            expect: {
                ...mockUrlParts,
                search: '?hello=there&why&derp=hi',
                searchParams: {
                    derp: ['hi'],
                    hello: ['there'],
                    why: [],
                },
                href: 'https://user:pass@example.com:8765/path/1/2?hello=there&why&derp=hi#time-to-go',
            },
        },
        {
            it: 'does not encode twice',
            inputs: [
                mockUrlString,
                {
                    search: {
                        something: '+4',
                    },
                },
                {
                    encoding: UrlEncoding.Encode,
                    searchParamStrategy: SearchParamStrategy.Clear,
                },
            ],
            expect: {
                ...mockUrlParts,
                search: '?something=%2B4',
                searchParams: {
                    something: ['+4'],
                },
                href: 'https://user:pass@example.com:8765/path/1/2?something=%2B4#time-to-go',
            },
        },
        {
            it: 'overwrites an existing domain',
            inputs: [
                mockUrlString,
                {
                    hostname: 'github.com',
                },
            ],
            expect: {
                ...mockUrlParts,
                domains: [
                    'github',
                    'com',
                ],
                hostname: 'github.com',
                origin: 'https://github.com:8765',
                host: 'github.com:8765',
                href: 'https://user:pass@github.com:8765/path/1/2?hello=there&why#time-to-go',
            },
        },
        {
            it: 'can overwrite url parts',
            inputs: [
                parseUrl(mockUrlString),
                {
                    hostname: 'github.com',
                },
            ],
            expect: {
                ...mockUrlParts,
                domains: [
                    'github',
                    'com',
                ],
                hostname: 'github.com',
                origin: 'https://github.com:8765',
                host: 'github.com:8765',
                href: 'https://user:pass@github.com:8765/path/1/2?hello=there&why#time-to-go',
            },
        },
        {
            it: 'merges an absolute path',
            inputs: [
                'example.com/path/',
                '/absolute-path',
            ],
            expect: {
                fullPath: '/absolute-path',
                hash: '',
                host: 'example.com',
                hostname: 'example.com',
                domains: [
                    'example',
                    'com',
                ],
                href: 'example.com/absolute-path',
                origin: 'example.com',
                password: '',
                pathname: '/absolute-path',
                paths: [
                    'absolute-path',
                ],
                port: '',
                protocol: '',
                search: '',
                searchParams: {},
                username: '',
            },
        },
        {
            it: 'merges a relative path',
            inputs: [
                'example.com/path?something=hi',
                './relative-path',
            ],
            expect: {
                fullPath: '/path/relative-path?something=hi',
                hash: '',
                host: 'example.com',
                hostname: 'example.com',
                domains: [
                    'example',
                    'com',
                ],
                href: 'example.com/path/relative-path?something=hi',
                origin: 'example.com',
                password: '',
                pathname: '/path/relative-path',
                paths: [
                    'path',
                    'relative-path',
                ],
                port: '',
                protocol: '',
                search: '?something=hi',
                searchParams: {
                    something: ['hi'],
                },
                username: '',
            },
        },
        {
            it: 'works with IPv6',
            inputs: [
                'https://[::1]:3000',
                {
                    paths: [
                        'hi',
                        'bye',
                    ],
                },
            ],
            expect: {
                fullPath: '/hi/bye',
                hash: '',
                password: '',
                pathname: '/hi/bye',
                paths: [
                    'hi',
                    'bye',
                ],
                port: '3000',
                protocol: 'https',
                search: '',
                searchParams: {},
                username: '',
                hostname: '[::1]',
                domains: [
                    '[::1]',
                ],
                origin: 'https://[::1]:3000',
                host: '[::1]:3000',
                href: 'https://[::1]:3000/hi/bye',
            },
        },
        {
            it: 'adds only a username',
            inputs: [
                'https://example.com/p',
                {
                    username: 'user',
                },
            ],
            expect: {
                ...emptyUrlParts,
                fullPath: '/p',
                pathname: '/p',
                paths: [
                    'p',
                ],
                protocol: 'https',
                username: 'user',
                hostname: 'example.com',
                domains: [
                    'example',
                    'com',
                ],
                origin: 'https://example.com',
                host: 'example.com',
                href: 'https://user@example.com/p',
            },
        },
        {
            it: 'adds only a password',
            inputs: [
                'https://example.com/p',
                {
                    password: 'pw',
                },
            ],
            expect: {
                ...emptyUrlParts,
                fullPath: '/p',
                pathname: '/p',
                paths: [
                    'p',
                ],
                protocol: 'https',
                password: 'pw',
                hostname: 'example.com',
                domains: [
                    'example',
                    'com',
                ],
                origin: 'https://example.com',
                host: 'example.com',
                href: 'https://:pw@example.com/p',
            },
        },
        {
            it: 'works with IPv6 and password',
            inputs: [
                'https://user:pass@[::1]:3000',
                {
                    paths: [
                        'hi',
                        'bye',
                    ],
                },
            ],
            expect: {
                fullPath: '/hi/bye',
                hash: '',
                password: 'pass',
                pathname: '/hi/bye',
                paths: [
                    'hi',
                    'bye',
                ],
                port: '3000',
                protocol: 'https',
                search: '',
                searchParams: {},
                username: 'user',
                hostname: '[::1]',
                domains: [
                    '[::1]',
                ],
                origin: 'https://[::1]:3000',
                host: '[::1]:3000',
                href: 'https://user:pass@[::1]:3000/hi/bye',
            },
        },
    ]);

    itCases(
        ({username, password}: {username: string; password: string}) => {
            const result = buildUrl({
                protocol: 'postgresql',
                hostname: 'db.example.com',
                port: 5432,
                paths: ['my-db'],
                username,
                password,
            });

            return {
                username: result.username,
                password: result.password,
                href: result.href,
            };
        },
        [
            {
                it: 'encodes # in password',
                input: {
                    username: 'db-user',
                    password: 'abc#xyz',
                },
                expect: {
                    username: 'db-user',
                    password: 'abc#xyz',
                    href: 'postgresql://db-user:abc%23xyz@db.example.com:5432/my-db',
                },
            },
            {
                it: 'encodes ? in password',
                input: {
                    username: 'db-user',
                    password: 'pass?word',
                },
                expect: {
                    username: 'db-user',
                    password: 'pass?word',
                    href: 'postgresql://db-user:pass%3Fword@db.example.com:5432/my-db',
                },
            },
            {
                it: 'encodes @ in username',
                input: {
                    username: 'user@domain',
                    password: 'pass',
                },
                expect: {
                    username: 'user@domain',
                    password: 'pass',
                    href: 'postgresql://user%40domain:pass@db.example.com:5432/my-db',
                },
            },
        ],
    );

    it('handles missing base string input', () => {
        assert.deepEquals(
            buildUrl({
                hostname: 'example.com',
                search: {
                    hello: 'there',
                },
            }),
            {
                ...emptyUrlParts,
                hostname: 'example.com',
                domains: [
                    'example',
                    'com',
                ],
                href: 'example.com/?hello=there',
                origin: 'example.com',
                host: 'example.com',
                searchParams: {
                    hello: ['there'],
                },
                search: '?hello=there',
            },
        );
    });

    it('merges a relative path with leading spaces', () => {
        assert.deepEquals(
            buildUrl('example.com/path?something=hi', ' ./relative-path'),
            buildUrl('example.com/path?something=hi', './relative-path'),
        );
    });
});
