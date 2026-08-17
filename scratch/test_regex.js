function translateSql(sqlText) {
  let sql = sqlText;
  let index;
  while ((index = sql.toUpperCase().indexOf('DATEADD(MONTH,')) !== -1) {
    let openCount = 0;
    let endIndex = -1;
    for (let i = index + 7; i < sql.length; i++) {
      if (sql[i] === '(') openCount++;
      if (sql[i] === ')') {
        openCount--;
        if (openCount === 0) {
          endIndex = i;
          break;
        }
      }
    }
    if (endIndex !== -1) {
      const sub = sql.substring(index, endIndex + 1);
      const match = sub.match(/DATEADD\s*\(\s*MONTH\s*,\s*(-?\d+)/i);
      if (match) {
        const offset = match[1];
        sql = sql.substring(0, index) + `date('now', 'start of month', '${offset} month')` + sql.substring(endIndex + 1);
      } else {
        break;
      }
    } else {
      break;
    }
  }
  return sql;
}

const testQuery = "SELECT * FROM trips WHERE start_time >= DATEADD(MONTH, -5, DATEFROMPARTS(CAST(strftime('%Y', CURRENT_TIMESTAMP) AS INTEGER), CAST(strftime('%m', CURRENT_TIMESTAMP) AS INTEGER), 1)) AND start_time <= EOMONTH(CURRENT_TIMESTAMP)";
console.log('Result:', translateSql(testQuery));
