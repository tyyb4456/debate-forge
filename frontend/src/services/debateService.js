// debate-ui/src/services/debateService.js - ENHANCED VERSION

import api from './api';
import { API_ROOT, DUMMY_USER_ID } from './config';

export const debateService = {
  // Start a new debate
  async startDebate(topic, difficulty = 'standard') {
    const response = await api.post('/debate/start', {
      user_id: DUMMY_USER_ID,
      topic,
      difficulty,
    });
    return response.data;
  },

  // Send a message (non-streaming, we'll add streaming later)
  async sendMessage(sessionId, userInput) {
    const response = await api.post('/debate/message', {
      session_id: sessionId,
      user_input: userInput,
    });
    return response.data;
  },

  // End debate
  async endDebate(sessionId) {
    const response = await api.post('/debate/end', {
      session_id: sessionId,
      explicit_end: true,
    });
    return response.data;
  },
};

// ============================================================================
// ENHANCED SSE STREAMING WITH AGENT OUTPUTS
// ============================================================================

export class DebateStream {
  constructor(sessionId, message, callbacks) {
    const {
      onToken,        // (token: string) => void
      onStatus,       // (status: {agent, message}) => void
      onAgentOutput,  // (agent: string, output: object) => void
      onComplete,     // (data: object) => void
      onError,        // (error: Error) => void
    } = callbacks;

    this.eventSource = null;
    this.settled = false;

    const encodedMessage = encodeURIComponent(message);
    const url = `${API_ROOT}/debate/stream/${sessionId}?user_input=${encodedMessage}`;
    const es = new EventSource(url);
    this.eventSource = es;

    // Token: AI response text, streamed.
    es.addEventListener('token', (e) => {
      if (onToken) onToken(e.data);
    });

    // Status: which agent is currently working.
    es.addEventListener('status', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (onStatus) onStatus(data);
      } catch (error) {
        console.error('Failed to parse status event:', error);
      }
    });

    // Structured insights from each agent.
    es.addEventListener('agent_output', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (onAgentOutput) onAgentOutput(data.agent, data.output);
      } catch (error) {
        console.error('Failed to parse agent_output event:', error);
      }
    });

    // Turn finished. Settle once so a trailing connection error can't re-fire.
    es.addEventListener('complete', (e) => {
      if (this.settled) return;
      this.settled = true;
      try {
        const data = JSON.parse(e.data);
        if (onComplete) onComplete(data);
      } catch (error) {
        console.error('Failed to parse complete event:', error);
        if (onError) onError(new Error('Malformed stream completion'));
      }
      this.close();
    });

    // EventSource reserves the `error` event, so a server-sent `event: error`
    // is unreliable. Handle the native failure path exactly once.
    es.onerror = () => {
      if (this.settled) return;
      this.settled = true;
      console.error('SSE connection failed');
      if (onError) onError(new Error('SSE connection failed'));
      this.close();
    };
  }

  close() {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }
}