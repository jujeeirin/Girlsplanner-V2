import { CalendarEvent, LifeCategory } from '../types/planner';
import { getWorkspaceAccessToken } from './authService';
import { makeId } from './firestoreService';

export interface GoogleCalendarInfo {
  id: string;
  summary: string;
  primary?: boolean;
  timeZone?: string;
}

interface GoogleCalendarApiEvent {
  id?: string;
  summary?: string;
  description?: string;
  start?: { dateTime?: string; date?: string; timeZone?: string };
  end?: { dateTime?: string; date?: string; timeZone?: string };
  status?: string;
}

function requireToken(): string {
  const token = getWorkspaceAccessToken();
  if (!token) {
    throw new Error('Google Calendar is not authorized in this session. Please connect Google Calendar first.');
  }
  return token;
}

export async function listGoogleCalendars(): Promise<GoogleCalendarInfo[]> {
  const token = requireToken();
  const res = await fetch('https://www.googleapis.com/calendar/v3/users/me/calendarList', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Google Calendar list failed (${res.status}): ${err}`);
  }
  const json = await res.json();
  return (json.items || []) as GoogleCalendarInfo[];
}

export async function fetchGoogleCalendarEvents(
  calendarId: string,
  year: number,
  ownerId: string,
  yearId: string,
  defaultColor: string
): Promise<CalendarEvent[]> {
  const token = requireToken();
  const timeMin = new Date(Date.UTC(year, 0, 1, 0, 0, 0)).toISOString();
  const timeMax = new Date(Date.UTC(year, 11, 31, 23, 59, 59)).toISOString();

  const url = new URL(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`);
  url.searchParams.set('singleEvents', 'true');
  url.searchParams.set('orderBy', 'startTime');
  url.searchParams.set('maxResults', '250');
  url.searchParams.set('timeMin', timeMin);
  url.searchParams.set('timeMax', timeMax);

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Failed to fetch Google Calendar events (${res.status}): ${err}`);
  }
  const json = await res.json();
  const items = (json.items || []) as GoogleCalendarApiEvent[];

  return items
    .filter((item) => item.status !== 'cancelled' && item.id)
    .map((item) => {
      const allDay = Boolean(item.start?.date && !item.start?.dateTime);
      const startRaw = item.start?.dateTime || item.start?.date || `${year}-01-01`;
      const endRaw = item.end?.dateTime || item.end?.date || startRaw;

      const normalize = (val: string) => {
        if (allDay) return val.slice(0, 10);
        // Keep YYYY-MM-DDTHH:mm in local representation if possible
        const dt = new Date(val);
        if (Number.isNaN(dt.getTime())) return val.slice(0, 16);
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const d = String(dt.getDate()).padStart(2, '0');
        const hh = String(dt.getHours()).padStart(2, '0');
        const mm = String(dt.getMinutes()).padStart(2, '0');
        return `${y}-${m}-${d}T${hh}:${mm}`;
      };

      return {
        id: makeId('gcal'),
        ownerId,
        yearId,
        title: (item.summary || 'Untitled Event').slice(0, 200),
        description: (item.description || '').slice(0, 2000),
        start: normalize(startRaw),
        end: normalize(endRaw),
        allDay,
        timezone: item.start?.timeZone || 'Asia/Bangkok',
        category: 'Lifestyle' as LifeCategory,
        color: defaultColor,
        recurrence: 'none',
        googleEventId: item.id,
        syncStatus: 'synced',
      };
    });
}

function toGoogleEventPayload(ev: CalendarEvent): GoogleCalendarApiEvent {
  if (ev.allDay) {
    const startDate = ev.start.slice(0, 10);
    const endDate = ev.end.slice(0, 10) || startDate;
    return {
      summary: ev.title,
      description: ev.description || '',
      start: { date: startDate },
      end: { date: endDate },
    };
  }
  const tz = ev.timezone || 'Asia/Bangkok';
  const startDt = ev.start.length === 16 ? `${ev.start}:00` : ev.start;
  const endDt = ev.end.length === 16 ? `${ev.end}:00` : ev.end;
  return {
    summary: ev.title,
    description: ev.description || '',
    start: { dateTime: new Date(startDt).toISOString(), timeZone: tz },
    end: { dateTime: new Date(endDt).toISOString(), timeZone: tz },
  };
}

export async function createGoogleCalendarEvent(
  calendarId: string,
  ev: CalendarEvent
): Promise<string> {
  const token = requireToken();
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(toGoogleEventPayload(ev)),
    }
  );
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Failed to create event in Google Calendar (${res.status}): ${err}`);
  }
  const data = await res.json();
  return data.id as string;
}

export async function updateGoogleCalendarEvent(
  calendarId: string,
  googleEventId: string,
  ev: CalendarEvent
): Promise<void> {
  const token = requireToken();
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(googleEventId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(toGoogleEventPayload(ev)),
    }
  );
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Failed to update Google Calendar event (${res.status}): ${err}`);
  }
}

export async function deleteGoogleCalendarEvent(
  calendarId: string,
  googleEventId: string
): Promise<void> {
  const token = requireToken();
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(googleEventId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok && res.status !== 404 && res.status !== 410) {
    const err = await res.text();
    throw new Error(`Failed to delete Google Calendar event (${res.status}): ${err}`);
  }
}
