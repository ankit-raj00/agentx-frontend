import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ensureServer, serverStartedAt } from '../../services/server';

const TYPICAL_START_MS = 35 * 1000;

/** Small note above the sign-in and sign-up forms while the backend starts. */
export const ServerStatus = () => {
    const [failed, setFailed] = useState(false);
    const [elapsed, setElapsed] = useState(null); // null while nothing is starting
    const { checkAuth } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        let alive = true;
        const tick = setInterval(() => {
            const began = serverStartedAt();
            setElapsed(began ? Date.now() - began : null);
        }, 500);
        ensureServer()
            .then(async (wasOff) => {
                // A returning visitor may still have a valid session.
                if (wasOff && await checkAuth() && alive) navigate('/chat');
            })
            .catch((error) => {
                console.error(error);
                if (alive) setFailed(true);
            })
            .finally(() => {
                clearInterval(tick);
                if (alive) setElapsed(null);
            });
        return () => {
            alive = false;
            clearInterval(tick);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (failed) {
        return <p className="mb-6 text-sm text-center text-red-500">The server couldn't start. Please refresh the page to try again.</p>;
    }
    if (elapsed === null) return null;

    return (
        <div className="mb-6 text-sm text-center" style={{ color: 'var(--text-secondary)' }} role="status">
            <p>{elapsed > TYPICAL_START_MS
                ? 'Almost there, this is taking a little longer than usual.'
                : 'Getting the server ready, about 30 seconds. You can fill this in now.'}</p>
            <div className="mt-3 h-1 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border-color)' }}>
                <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(95, (elapsed / TYPICAL_START_MS) * 95)}%`, backgroundColor: 'var(--accent)' }}
                />
            </div>
        </div>
    );
};
