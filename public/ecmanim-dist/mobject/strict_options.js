// Closed ("strict") versions of option types whose public interface carries a
// `[key: string]: any` index signature. The open interfaces accept any key, so
// a misspelled option is silently ignored; these list exactly the options the
// class reads, so a misspelling is a type error. Opt in where you build the
// options:
//
//   new NumberLine({ xRange: [0, 5], inculdeNumbers: true } satisfies StrictNumberLineConfig);
//   //                                ~~~~~~~~~~~~~~ error: did you mean includeNumbers?
//
// Types only: nothing here exists at run time, and the classes still take the
// open interfaces (which stay as they are until 1.0).
export {};
//# sourceMappingURL=strict_options.js.map