// Make a new Owner password for Doc Scan. Run on your own computer:  node scan/tools/owner-reset.js
// It asks for the new password (hidden), then prints ONE SQL line. Paste that line in Cloudflare -> D1 -> your Scan database -> Console -> Execute.
// The password never leaves your computer; only a salted hash goes into the SQL.
const crypto=require('crypto');
const rl=require('readline').createInterface({input:process.stdin,output:process.stdout,terminal:true});
rl._writeToOutput=function(s){if(rl._q&&/[\r\n]/.test(s))rl.output.write(s)};
rl._q=false;process.stdout.write('New Owner password (min 6 characters, hidden): ');rl._q=true;
rl.question('',p=>{rl.close();console.log('');
  if(p.length<6){console.log('Too short. Run again.');process.exit(1)}
  const salt=crypto.randomBytes(12).toString('hex'),hash=crypto.pbkdf2Sync(p,salt,100000,32,'sha256').toString('hex');
  console.log("\nPaste this in the D1 Console, then press Execute:\n\nUPDATE users SET salt='"+salt+"',hash='"+hash+"',active=1 WHERE role='owner';\nDELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE role='owner');\n")});
