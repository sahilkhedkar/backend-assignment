const fs = require('fs')
const esc = s => s.replace(/\\/g, '\\\\').replace(/^\./gm, '\\&.')
const code = f => esc(fs.readFileSync(f, 'utf8'))
const text = `.TL
Backend Programming Lab Report
.AU
Sahil Khedkar - 24BTRCT108
.NH 1
Experiment 4: Record Change Counter
.PP
Aim: To build a React.js interface that displays Experiment 3 records, updates a selected record, stores the update permanently, and shows the number of changes with a thank-you message.
.NH 2
Requirements
.PP
server.js is required for the API and JSON updates. count.json is required to preserve update counts after restarting the server. The project uses exp3/customers_altered.json as its customer data file.
.NH 1
Source Code: App.jsx
.nf
${code('src/App.jsx')}
.fi
.NH 1
Source Code: server.js
.nf
${code('server.js')}
.fi
.NH 1
Output
.PP
The output page contains customer records, the selected customer count, an update form and a confirmation message.
.PSPIC output.png
.NH 1
Result
.PP
Experiment 4 was implemented successfully. React communicates with the Node.js server, updates the Experiment 3 JSON record, stores the count in count.json, and displays a confirmation message.
`
fs.writeFileSync('/tmp/sahil-exp4.roff', text)
