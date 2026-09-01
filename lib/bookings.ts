import { env } from 'cloudflare:workers';

const venueId = 'tagbilaran-pilot';

export async function ensureDatabase(){
  const db=env.DB;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS venues (id TEXT PRIMARY KEY, name TEXT NOT NULL, area TEXT NOT NULL, price_centavos INTEGER NOT NULL, opens_at TEXT NOT NULL, closes_at TEXT NOT NULL)'),
    db.prepare("CREATE TABLE IF NOT EXISTS bookings (id TEXT PRIMARY KEY, venue_id TEXT NOT NULL, player_id TEXT NOT NULL, player_email TEXT NOT NULL, booking_date TEXT NOT NULL, start_time TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', payment_method TEXT NOT NULL DEFAULT 'pay_at_court', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)"),
    db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_venue_slot ON bookings (venue_id, booking_date, start_time)'),
  ]);
  await db.prepare('INSERT OR IGNORE INTO venues (id,name,area,price_centavos,opens_at,closes_at) VALUES (?,?,?,?,?,?)').bind(venueId,'Tagbilaran Pickleball Court','Poblacion, Tagbilaran City',25000,'17:00','22:00').run();
}

export async function createBooking(input:{playerId:string;playerEmail:string;bookingDate:string;startTime:string}){
  await ensureDatabase(); const now=new Date().toISOString(); const id=`BP-${crypto.randomUUID().slice(0,8).toUpperCase()}`;
  await env.DB.prepare("INSERT INTO bookings (id,venue_id,player_id,player_email,booking_date,start_time,status,payment_method,created_at,updated_at) VALUES (?,?,?,?,?,?,'pending','pay_at_court',?,?)").bind(id,venueId,input.playerId,input.playerEmail,input.bookingDate,input.startTime,now,now).run();
  return {id,status:'pending'};
}

export async function listBookings(){await ensureDatabase();return (await env.DB.prepare('SELECT id,player_email AS playerEmail,booking_date AS bookingDate,start_time AS startTime,status,created_at AS createdAt FROM bookings WHERE venue_id=? ORDER BY booking_date,start_time').bind(venueId).all()).results;}
export async function decideBooking(id:string,status:'confirmed'|'rejected'){await ensureDatabase();return env.DB.prepare("UPDATE bookings SET status=?,updated_at=? WHERE id=? AND venue_id=? AND status='pending'").bind(status,new Date().toISOString(),id,venueId).run();}
