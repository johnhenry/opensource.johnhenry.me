/** Run a render that writes `output`. With `log_to_file` its messages also go to `<log_dir>/<name of output>.log`. */
export declare function withLogFile<T>(output: string, run: () => Promise<T>): Promise<T>;
//# sourceMappingURL=log_file.d.ts.map