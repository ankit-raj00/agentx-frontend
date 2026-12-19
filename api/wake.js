import { AwsClient } from 'aws4fetch';

// Starts the backend server from the login popup. Its AWS key can only call
// StartInstances on that one server; the server powers itself off when idle.
// Names avoid the AWS_ prefix because Vercel reserves it.
const { WAKE_AWS_ACCESS_KEY_ID, WAKE_AWS_SECRET_ACCESS_KEY, WAKE_INSTANCE_ID } = process.env;

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'method_not_allowed' });
    }
    let sameSite = false;
    try {
        sameSite = new URL(req.headers.origin).host === req.headers.host;
    } catch { /* missing or malformed Origin */ }
    if (!sameSite) return res.status(403).json({ error: 'forbidden' });

    if (!WAKE_AWS_ACCESS_KEY_ID || !WAKE_AWS_SECRET_ACCESS_KEY || !WAKE_INSTANCE_ID) {
        console.error('wake: environment variables are not set');
        return res.status(500).json({ error: 'not_configured' });
    }

    try {
        const aws = new AwsClient({
            accessKeyId: WAKE_AWS_ACCESS_KEY_ID,
            secretAccessKey: WAKE_AWS_SECRET_ACCESS_KEY,
            region: 'us-east-1',
            service: 'ec2',
            retries: 1,
        });
        const response = await aws.fetch('https://ec2.us-east-1.amazonaws.com/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8' },
            body: new URLSearchParams({
                Action: 'StartInstances',
                Version: '2016-11-15',
                'InstanceId.1': WAKE_INSTANCE_ID,
            }).toString(),
        });
        // Starting a server that is already running succeeds, so this is safe to repeat.
        if (response.ok) return res.status(202).json({ status: 'starting' });

        const code = (await response.text()).match(/<Code>([^<]+)<\/Code>/)?.[1];
        // Still shutting down from the last session: the popup tries again shortly.
        if (code === 'IncorrectInstanceState') return res.status(409).json({ status: 'stopping' });
        console.error('wake: StartInstances failed', response.status, code);
    } catch (error) {
        console.error('wake: request failed', error.message);
    }
    return res.status(502).json({ error: 'start_failed' });
}
