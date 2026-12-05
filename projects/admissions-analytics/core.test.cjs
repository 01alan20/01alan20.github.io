const assert = require('node:assert/strict');
const {parseCSV,normalise,summarise} = require('./core.js');
assert.deepEqual(parseCSV('A,B\r\n"hello, world","a""b"\r\n"two\nlines",x'),[{A:'hello, world',B:'a"b'},{A:'two\nlines',B:'x'}]);
const data=normalise([
 {'Create Date':'2024-01-01 18:00','Enquiry Status':'Enrolled','Date of Tour (A)':'2024-01-11','Application Submit Date (A)':'2024-01-21','Marketing emails clicked':'0','Number of times contacted':''},
 {'Create Date':'2024-01-10','Enquiry Status':'Drop','Date of Tour (A)':'2024-01-01','Application Submit Date (A)':'2024-01-30'},
 {'Create Date':'2024-01-01','Enquiry Status':'Withdrawn'},
 {'Create Date':'2024-01-01','Enquiry Status':'Non-Marketing'},
 {'Create Date':'2024-01-01','Enquiry Status':'Future Prospect'},
 {'Create Date':'2024-01-01','Enquiry Status':'Open','Date of Tour (A)':'2024-02-30'}
]);
const s=summarise(data);
assert.equal(s.total,5); assert.equal(s.excluded,1); assert.equal(s.enrolled,1);assert.equal(s.withdrawn,1);
assert.equal(s.intervals[0].n,1);assert.equal(s.intervals[0].median,10);assert.equal(s.intervals[0].invalid,1);
assert.equal(s.intervals[1].n,2);assert.equal(s.intervals[1].median,20);
assert.equal(s.intervals[2].n,1);assert.equal(s.intervals[2].median,10);
assert.equal(data[0].clicks,0);assert.equal(data[1].clicks,null);assert.equal(data[0].contacts,null);
assert.equal(data[5].campuses[0].tour,null);
const cross=normalise([{'Create Date':'2024-01-01','Enquiry Status':'Open','Date of Tour (A)':'2024-01-05','Date of Tour (B)':'','Application Submit Date (A)':'','Application Submit Date (B)':'2024-01-09'}]);
assert.equal(summarise(cross).intervals[2].n,0,'Never pair milestones across campuses');
assert.equal(summarise([]).intervals[0].median,null);
console.log('Analytical checks passed: parsing, cohort reconciliation, date validity, missingness, campus pairing, empty state.');
