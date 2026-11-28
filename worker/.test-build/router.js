function compilePath(path) {
    const parameterNames = [];
    const segments = path.split('/').filter((segment) => segment.length > 0);
    const pattern = segments
        .map((segment) => {
        if (segment.startsWith(':')) {
            parameterNames.push(segment.slice(1));
            return '([^/]+)';
        }
        return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
        .join('/');
    return {
        regex: new RegExp(`^/${pattern}/?$`),
        parameterNames,
    };
}
export class Router {
    compiled;
    constructor(routes) {
        this.compiled = routes.map((route) => ({
            route,
            ...compilePath(route.path),
        }));
    }
    match(method, pathname) {
        for (const candidate of this.compiled) {
            if (candidate.route.method !== method)
                continue;
            const match = candidate.regex.exec(pathname);
            if (!match)
                continue;
            const params = {};
            candidate.parameterNames.forEach((name, index) => {
                params[name] = decodeURIComponent(match[index + 1] ?? '');
            });
            return { route: candidate.route, params };
        }
        return null;
    }
}
