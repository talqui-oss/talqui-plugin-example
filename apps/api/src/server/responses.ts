import { IHttpResponse } from './types';

export const responseOk = <T = unknown>(data: T): IHttpResponse<T> => ({
  statusCode: 200,
  body: data,
});

export const responseCreated = <T = unknown>(data: T): IHttpResponse<T> => ({
  statusCode: 201,
  body: data,
});

export const responseBadRequest = (): IHttpResponse<Record<string, never>> => ({
  statusCode: 400,
  body: {},
});
