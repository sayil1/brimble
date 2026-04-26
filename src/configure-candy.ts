import db from "./db.js";
const CADDY_ADMIN = 'http://localhost:2019';
export async function configureCaddy(id: string, port: any) {
    const route = {
        match: [{ path: [`/app-${id}/*`] }],
        handle: [
            {
                handler: 'subroute',
                routes: [{
                    handle: [
                        {
                            handler: 'rewrite',
                            strip_path_prefix: `/app-${id}`
                        },
                        {
                            handler: 'reverse_proxy',
                            upstreams: [{ dial: `host.docker.internal:${port}` }]
                        }
                    ]
                }]
            }
        ]
    };

    const res = await fetch(
        `${CADDY_ADMIN}/config/apps/http/servers/srv0/routes/0`,
        {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Origin': '//0.0.0.0:2019'
            },
            body: JSON.stringify(route) 
        }
    );

    if (!res.ok) {
        const error = await res.text();
        throw new Error(`Caddy config failed: ${error}`);
    }

    db.prepare('UPDATE deployments SET url = ? WHERE id = ?')
        .run(`http://localhost/app-${id}/`, id);

    console.log(`[CADDY] app-${id} live at http://localhost/app-${id}/`);
    return `http://localhost/app-${id}/`;
}

export async function initCaddy() {
    await fetch(`${CADDY_ADMIN}/config/apps/http/servers/srv0/routes`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([])
    });
    console.log('[CADDY] initialized');
}