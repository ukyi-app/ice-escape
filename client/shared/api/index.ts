import { treaty } from '@elysiajs/eden';
import type { App } from '@server/adapters/driving/http/app';

// parseDate 를 켜 두면 날짜처럼 생긴 글자(예: 2024-01-01)가 Date 객체로 바뀐다.
export const api = treaty<App>(location.origin, { parseDate: false }).api;
