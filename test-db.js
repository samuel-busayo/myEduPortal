import pkg from 'pg';
const { Client } = pkg;

const client = new Client({
  connectionString: "postgresql://postgres:passwordmay27@127.0.0.1:5432/myEduportal?schema=public"
});

client.connect()
  .then(() => {
    console.log("Connection successful");
    process.exit(0);
  })
  .catch(err => {
    console.error("Connection failed:", err.message);
    process.exit(1);
  });
