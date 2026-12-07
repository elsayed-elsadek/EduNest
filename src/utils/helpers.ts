// utility helpers shared across the frontend

/**
 * Format a date or datetime value into a string that matches the backend
 * expectation (YYYY-MM-DD HH:mm:ss) using the local timezone. The API
 * previously accepted ISO strings but the server now wants the space-separated
 * format without milliseconds or timezone suffix.
 */
export function formatDateTimeLocal(input: string | Date): string {
    const pad = (n: number) => n.toString().padStart(2, '0');

    if (typeof input === 'string') {
        // Date-only input (YYYY-MM-DD) should not be parsed as UTC midnight.
        const dateOnly = input.match(/^(\d{4}-\d{2}-\d{2})$/);
        if (dateOnly) {
            const date = dateOnly[1];
            const now = new Date();
            const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
            // Backend validates FutureOrPresent/Future on LocalDateTime. Midnight for
            // "today" can already be in the past by submission time, so use current
            // local time for today; keep future/past selected dates stable at 00:00:00.
            if (date === today) {
                return `${date} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
            }
            return `${date} 00:00:00`;
        }

        // datetime-local input (YYYY-MM-DDTHH:mm or YYYY-MM-DDTHH:mm:ss)
        const localDateTime = input.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
        if (localDateTime) {
            const [, date, hh, mm, ss] = localDateTime;
            return `${date} ${hh}:${mm}:${ss ?? '00'}`;
        }
    }

    const d = new Date(input);

    const year = d.getFullYear();
    const month = pad(d.getMonth() + 1);
    const day = pad(d.getDate());
    const hour = pad(d.getHours());
    const minute = pad(d.getMinutes());
    const second = pad(d.getSeconds());

    return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
}
