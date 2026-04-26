import { execSync, spawn } from "child_process";
import { getContainerPort } from "./get-container-port.js";
import { configureCaddy } from "./configure-candy.js";

export async function startContainer(id: string) {
    const imageName = `app-${id}`;
    const containerName = `brimble-cont-${id}`;

    try {
        execSync(`docker rm -f brimble-cont-${id} 2>/dev/null || true`);
    } catch (e) {
    }

const hostPort = Math.floor(Math.random() * 10000) + 40000; 
const appPort = 3000; 

const dockerRun = spawn('docker', [
    'run',
    '-d',
    '--name', containerName,
    '--network', 'brimble-net',
    '-e', `PORT=${appPort}`,     
    '-p', `${hostPort}:${appPort}`, 
    imageName
]);

    return new Promise((resolve, reject) => {
        dockerRun.on('close', async (code) => {
            if (code === 0) {
                try {
                    const port = await getContainerPort(containerName);
                    console.log(`Container ${containerName} is running on port ${port}`);
                    await configureCaddy(id, port);


                    resolve(port);
                } catch (e: any) {
                    console.error(`[POST-RUN ERROR]: ${e.message}`);
                    reject(e);
                }
            } else {
                console.error(`[DOCKER FAIL] Exit Code: ${code}. Reason: `);
                reject(new Error(`Docker run failed with code ${code}: `));
            }
        });
    });
}