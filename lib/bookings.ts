import { env } from 'cloudflare:workers';

const venueId = 'tagbilaran-pilot';

export async function ensureDatabase(){
  const db=env.DB;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS venues (id TEXT PRIMARY KEY, name TEXT NOT NULL, area TEXT NOT NULL, price_centavos INTEGER NOT NULL, opens_at TEXT NOT NULL, closes_at TEXT NOT NULL, court_count INTEGER NOT NULL DEFAULT 1)'),
    db.prepare("CREATE TABLE IF NOT EXISTS bookings (id TEXT PRIMARY KEY, venue_id TEXT NOT NULL, player_id TEXT NOT NULL, player_email TEXT NOT NULL, booking_date TEXT NOT NULL, start_time TEXT NOT NULL, court_number INTEGER, status TEXT NOT NULL DEFAULT 'pending', payment_method TEXT NOT NULL DEFAULT 'pay_at_court', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)"),
  ]);
  const columns=await db.prepare("PRAGMA table_info('venues')").all<{name:string}>();
  if(!columns.results.some(column=>column.name==='court_count'))await db.prepare('ALTER TABLE venues ADD COLUMN court_count INTEGER NOT NULL DEFAULT 1').run();
  const bookingColumns=await db.prepare("PRAGMA table_info('bookings')").all<{name:string}>();
  if(!bookingColumns.results.some(column=>column.name==='court_number'))await db.prepare('ALTER TABLE bookings ADD COLUMN court_number INTEGER').run();
  await db.prepare('DROP INDEX IF EXISTS idx_bookings_venue_slot').run();
  await db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_confirmed_court_slot ON bookings (venue_id, booking_date, start_time, court_number) WHERE status='confirmed' AND court_number IS NOT NULL").run();
  await db.prepare('INSERT OR IGNORE INTO venues (id,name,area,price_centavos,opens_at,closes_at,court_count) VALUES (?,?,?,?,?,?,?)').bind(venueId,'Tagbilaran Pickleball Court','Poblacion, Tagbilaran City',25000,'17:00','22:00',1).run();
}

export async function createBooking(input:{playerId:string;playerEmail:string;bookingDate:string;startTime:string}){
  await ensureDatabase(); const now=new Date().toISOString(); const id=`BP-${crypto.randomUUID().slice(0,8).toUpperCase()}`;
  await env.DB.prepare("INSERT INTO bookings (id,venue_id,player_id,player_email,booking_date,start_time,status,payment_method,created_at,updated_at) VALUES (?,?,?,?,?,?,'pending','pay_at_court',?,?)").bind(id,venueId,input.playerId,input.playerEmail,input.bookingDate,input.startTime,now,now).run();
  return {id,status:'pending'};
}

export async function listBookings(){await ensureDatabase();return (await env.DB.prepare('SELECT id,player_email AS playerEmail,booking_date AS bookingDate,start_time AS startTime,court_number AS courtNumber,status,created_at AS createdAt FROM bookings WHERE venue_id=? ORDER BY booking_date,start_time,court_number').bind(venueId).all()).results;}
export async function decideBooking(id:string,status:'confirmed'|'rejected'){
  await ensureDatabase();
  if(status==='rejected')return {result:await env.DB.prepare("UPDATE bookings SET status='rejected',court_number=NULL,updated_at=? WHERE id=? AND venue_id=? AND status='pending'").bind(new Date().toISOString(),id,venueId).run(),courtNumber:null};
  const booking=await env.DB.prepare("SELECT booking_date AS bookingDate,start_time AS startTime FROM bookings WHERE id=? AND venue_id=? AND status='pending'").bind(id,venueId).first<{bookingDate:string;startTime:string}>();
  if(!booking)throw new Error('Booking is no longer pending.');
  const venue=await getVenueSettings() as {courtCount:number}|null; const courtCount=venue?.courtCount??1;
  const used=await env.DB.prepare("SELECT court_number AS courtNumber FROM bookings WHERE venue_id=? AND booking_date=? AND start_time=? AND status='confirmed' AND court_number IS NOT NULL").bind(venueId,booking.bookingDate,booking.startTime).all<{courtNumber:number}>();
  const usedSet=new Set(used.results.map(row=>row.courtNumber)); let courtNumber=0; for(let candidate=1;candidate<=courtCount;candidate++){if(!usedSet.has(candidate)){courtNumber=candidate;break}}
  if(!courtNumber)throw new Error('All courts are already booked for this time.');
  await env.DB.prepare("UPDATE bookings SET status='confirmed',court_number=?,updated_at=? WHERE id=? AND venue_id=? AND status='pending'").bind(courtNumber,new Date().toISOString(),id,venueId).run();
  return {courtNumber};
}
export async function getVenueSettings(){await ensureDatabase();return env.DB.prepare('SELECT id,name,area,price_centavos AS priceCentavos,opens_at AS opensAt,closes_at AS closesAt,court_count AS courtCount FROM venues WHERE id=?').bind(venueId).first();}
export async function updateCourtCount(courtCount:number){await ensureDatabase();const highest=await env.DB.prepare("SELECT MAX(court_number) AS highest FROM bookings WHERE venue_id=? AND status='confirmed'").bind(venueId).first<{highest:number|null}>();if((highest?.highest??0)>courtCount)throw new Error(`Court ${highest!.highest} still has a confirmed booking.`);return env.DB.prepare('UPDATE venues SET court_count=? WHERE id=?').bind(courtCount,venueId).run();}
