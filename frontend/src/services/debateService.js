// debate-ui/src/services/debateService.js - ENHANCED VERSION

import { post } from './api';
import { API_ROOT, DUMMY_USER_ID } from './config';

export const debateService = {
  // Start a new debate
  async startDebate(topic, difficulty = 'standard') {
    return post('/debate/start', { user_id: DUMMY_USER_ID, topic, difficulty });
  },

  // Send a message (non-streaming, we'll add streaming later)
  async sendMessage(sessionId, userInput) {
    return post('/debate/message', { session_id: sessionId, user_input: userInput });
  },

  // End debate
  async endDebate(sessionId) {
    return post('/debate/end', { session_id: sessionId, explicit_end: true });
  },
};

// ============================================================================
// ENHANCED SSE STREAMING WITH AGENT OUTPUTS
// ----------------------------------------------------------------------------
// Uses fetch + ReadableStream instead of EventSource so we can send request
// headers (ngrok's free tier requires `ngrok-skip-browser-warning`), which
// EventSource cannot set. Parses the same `event:` / `data:` SSE frames the
// backend emits.
// ============================================================================

export class DebateStream {
  constructor(sessionId, message, callbacks) {
    this.controller = new AbortController();
    this.settled = false;

    const encodedMessage = encodeURIComponent(message);
    const url = `${API_ROOT}/debate/stream/${sessionId}?user_input=${encodedMessage}`;
    this.consume(url, callbacks);
  }

  async consume(url, callbacks) {
    try {
      const res = await fetch(url, {
        headers: { 'ngrok-skip-browser-warning': 'true' },
        signal: this.controller.signal,
      });
      if (!res.ok || !res.body) {
        throw new Error(`Stream answered ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        buffer = buffer.replace(/\r\n/g, '\n');

        let boundary;
        while ((boundary = buffer.indexOf('\n\n')) !== -1) {
          const frame = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          this.handleFrame(frame, callbacks);
        }
      }

      if (buffer.trim()) this.handleFrame(buffer, callbacks);

      // Server closed without a `complete` event.
      if (!this.settled) {
        this.settled = true;
        callbacks.onError?.(new Error('SSE stream closed unexpectedly'));
      }
    } catch (err) {
      if (this.settled) return;
      this.settled = true;
      if (err.name === 'AbortError') return;
      console.error('SSE connection failed', err);
      callbacks.onError?.(new Error('SSE connection failed'));
    }
  }

  handleFrame(frame, callbacks) {
    let event = 'message';
    const dataLines = [];

    for (const line of frame.split('\n')) {
      if (!line || line.startsWith(':')) continue;
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).replace(/^ /, ''));
    }

    const data = dataLines.join('\n');

    switch (event) {
      case 'token':
        callbacks.onToken?.(data);
        break;
      case 'status':
        try {
          callbacks.onStatus?.(JSON.parse(data));
        } catch (error) {
          console.error('Failed to parse status event:', error);
        }
        break;
      case 'agent_output':
        try {
          const parsed = JSON.parse(data);
          callbacks.onAgentOutput?.(parsed.agent, parsed.output);
        } catch (error) {
          console.error('Failed to parse agent_output event:', error);
        }
        break;
      case 'complete':
        if (this.settled) return;
        this.settled = true;
        try {
          callbacks.onComplete?.(JSON.parse(data));
        } catch (error) {
          console.error('Failed to parse complete event:', error);
          callbacks.onError?.(new Error('Malformed stream completion'));
        }
        this.close();
        break;
      case 'error':
        if (this.settled) return;
        this.settled = true;
        callbacks.onError?.(new Error('The server reported a stream error'));
        this.close();
        break;
      default:
        break;
    }
  }

  close() {
    if (this.controller) {
      this.controller.abort();
      this.controller = null;
    }
  }
}
