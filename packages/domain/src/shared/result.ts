// Declaration Merging

export type Result<T, E = Error>
  = | { isSuccess: true, value: T, error?: undefined }
    | { isSuccess: false, error: E, value?: undefined }

// eslint-disable-next-line ts/no-redeclare
export const Result = {
  ok: <T>(value: T): Result<T, never> => ({ isSuccess: true, value }),
  fail: <E>(error: E): Result<never, E> => ({ isSuccess: false, error }),
}
