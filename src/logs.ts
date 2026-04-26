import { EventEmitter } from 'events';
import type { Request, Response } from "express";
import db from "./db.js";

export const logEmitter = new EventEmitter();

export function logsHandler(req: Request, res: Response) {
    let { id } = req.params;
    if (Array.isArray(id)) {
        id = id[0];
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    res.flushHeaders();

    const existingLogs = db
        .prepare("SELECT message FROM logs WHERE deploy_id = ? ORDER BY id ASC")
        .all(id);

    existingLogs.forEach((log: any) => {
        res.write(`data: ${JSON.stringify({ message: log.message })}\n\n`);
    });

    res.write(`data: ${JSON.stringify({ message: "connected" })}\n\n`);

    const heartbeat = setInterval(() => {
        res.write(': ping\n\n');
    }, 15000);

    const onLog = (data: { id: any; message: string }) => {
        if (id && parseInt(data.id) === parseInt(id as string)) {
            res.write(`data: ${JSON.stringify({ message: data.message })}\n\n`);
            (res as any).flush?.();
        }
    };

    logEmitter.on('log', onLog);

    req.on('close', () => {
        clearInterval(heartbeat);
        logEmitter.off('log', onLog);
        res.end();
    });
}