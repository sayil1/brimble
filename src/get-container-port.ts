import { execSync } from 'child_process';

export async function getContainerPort(containerName: string): Promise<string> {
    await new Promise(r => setTimeout(r, 2000));

    const raw = execSync(
        `docker inspect --format='{{json .NetworkSettings.Ports}}' ${containerName}`
    ).toString().trim().replace(/'/g, '');

    const ports = JSON.parse(raw);
    const firstKey = Object.keys(ports)[0];

    if (!firstKey) throw new Error(`No port found for ${containerName}`);

    const hostPort = ports[firstKey]?.[0]?.HostPort;

    if (!hostPort) throw new Error(`No port found for ${containerName}`);

    console.log(`[PORT] ${containerName} → host:${hostPort}`);
    return hostPort;
}