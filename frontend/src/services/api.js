import axios from 'axios';
import { API_ROOT } from './config';

const api = axios.create({
  baseURL: API_ROOT,
  headers: {
    'Content-Type': 'application/json',
  },
});

export default api;
