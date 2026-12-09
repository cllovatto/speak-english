export type LogFields = Readonly<Record<string, string | number | boolean | null>>;

export type Logger = (event: string, fields?: LogFields) => void;

export const stdoutLogger: Logger = (event, fields = {}) => {
  console.log(JSON.stringify({ at: new Date().toISOString(), event, ...fields }));
};
