export function createDb() {
  const heartbeatRuns: any[] = [];
  const issues = new Map();

  return {
    heartbeatRuns,
    issues,
    insert(table: any) {
      return {
        values: async (row: any) => {
          if (table === 'issues') {
            issues.set(row.id, row);
          }
          if (table === 'heartbeatRuns') {
            heartbeatRuns.push(row);
          }
        },
      };
    },
    delete(table: any) {
      // Return a Promise to be awaited in tests
      return Promise.resolve().then(() => {
        if (table === 'heartbeatRuns') heartbeatRuns.length = 0;
        if (table === 'issues') issues.clear();
      });
    },
    select() {
      return {
        from: () => ({ where: () => ({ then: async () => [] }) }),
      };
    },
    insertRow: (table: string, row: any) => {
      if (table === 'issues') issues.set(row.id, row);
      if (table === 'heartbeatRuns') heartbeatRuns.push(row);
    },
  };
}
