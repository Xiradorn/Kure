/** Kure dev sandbox: isolated synthetic Vault, never touches the user's financial records. */
import {randomUUID} from 'node:crypto';
import {hashPassword} from './auth.mjs';

export function seedDemoVault(repo, password){
  const today=new Date();
  const day=(monthsBack,dayOfMonth=1)=>{const d=new Date(today.getFullYear(),today.getMonth()-monthsBack,Math.min(dayOfMonth,28));return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
  const now=new Date().toISOString().slice(0,19).replace('T',' ');
  const accounts=[
    {id:randomUUID(),name:'Conto principale · DEMO',type:'bank',opening_cents:190000,track_balance:1,archived:0,created_at:now},
    {id:randomUUID(),name:'Risparmi · DEMO',type:'bank',opening_cents:280000,track_balance:1,archived:0,created_at:now},
    {id:randomUUID(),name:'Spese casa · DEMO',type:'cash',opening_cents:18000,track_balance:0,archived:0,created_at:now}
  ];
  repo.insert('users',{id:randomUUID(),username:'demo',role:'owner',password_hash:hashPassword(password),disabled:false,created_at:now});
  for(const a of accounts)repo.insert('accounts',a);
  const categories=['Alimentari','Trasporti','Casa','Software','Tempo libero','Salute'];
  const descriptions=['Spesa supermercato','Abbonamento trasporti','Bollette domestiche','Software online','Cinema e libri','Farmacia'];
  let txCount=0;
  for(let month=8;month>=0;month--){
    repo.insert('transactions',{id:randomUUID(),account_id:accounts[0].id,invoice_id:null,occurred_on:day(month,6),amount_cents:250000+month*3100,kind:'income',category:'Lavoro',description:'Compenso mensile · DEMO',tax_relevant:0,transfer_group:null,created_at:now});txCount++;
    for(let i=0;i<6;i++){
      repo.insert('transactions',{id:randomUUID(),account_id:accounts[0].id,invoice_id:null,occurred_on:day(month,8+i*3),amount_cents:-(3200+i*1700+(month%3)*900),kind:'expense',category:categories[i],description:descriptions[i]+' · DEMO',tax_relevant:0,transfer_group:null,created_at:now});txCount++;
    }
  }
  repo.insert('reserves',{id:randomUUID(),label:'Fondo emergenza · DEMO',amount_cents:60000,kind:'savings',created_at:now});
  repo.insert('fiscal_obligations',{id:randomUUID(),tax_year:today.getFullYear(),category:'advance1',title:'Acconto fiscale · DEMO',due_date:day(0,28),estimated_cents:85000,confirmed_cents:null,f24_code:'1790',note:'Simulazione, non una scadenza reale',created_at:now});
  repo.insert('bills',{id:randomUUID(),title:'Internet casa · DEMO',amount_cents:3590,due_date:day(0,24),category:'Casa',paid:0,paid_on:null,note:'Dato simulato',created_at:now});
  repo.insert('invoices',{id:randomUUID(),direction:'issued',counterpart:'Cliente dimostrativo',vat_number:'',number:'DEMO-001',issue_date:day(0,2),due_date:day(0,28),total_cents:250000,source:'demo',review_required:0,file_name:null,file_sha256:null,file_path:null,created_at:now});
  return {accounts:accounts.length,transactions:txCount,invoices:1,bills:1,reserves:1,fiscal_obligations:1};
}
