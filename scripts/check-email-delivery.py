"""Opt-in real SMTP/IMAP acceptance, restricted to the configured Gmail self inbox.

Uses the actual OTP/action/milestone sender functions with synthetic references.
Creates no auth challenge, customer job, business row or queue delivery.
"""
import argparse
import email
import imaplib
import json
import os
import subprocess
import time
from email.header import decode_header, make_header
from email.utils import getaddresses

from env_handoff import ROOT, plain, values
from email_branding import email_brand, matching_code

NODE = r"""
try {
  const {config}=await import('./apps/api/src/config.ts');
  const {sendEmailOtp}=await import('./apps/api/src/email-otp-delivery.ts');
  const {sendMilestoneEmail}=await import('./apps/api/src/milestone-email.ts');
  const {randomInt, randomUUID}=await import('node:crypto');
  const code=String(randomInt(100000,1000000));
  const settings={host:config.SMTP_HOST,port:config.SMTP_PORT,user:config.SMTP_USER,password:config.SMTP_PASSWORD,from:config.SMTP_FROM};
  if(config.SMTP_HOST!=='smtp.gmail.com'||config.SMTP_USER!==config.SMTP_FROM) throw Error();
  const receipts=[];
  for(const purpose of ['sign-in','action confirmation']) receipts.push({purpose,...await sendEmailOtp(config.SMTP_USER,code,settings,purpose)});
  receipts.push({purpose:'status',...await sendMilestoneEmail({id:randomUUID(), attempts:0,milestone:'E_POD_AVAILABLE',email:config.SMTP_USER,order_id:'controlled-email-test',order_ref:'CONTROLLED-EMAIL-TEST',consignment_ref:'CONTROLLED-EMAIL-TEST',event_at:new Date(),email_verified:true,membership_active:true})});
  console.log(JSON.stringify(receipts));
} catch { console.error('Controlled email send failed; provider details withheld'); process.exitCode=1; }
"""

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--send-self-test',action='store_true',required=True)
    parser.parse_args()
    try:
        settings={key:plain(value) for key,value in values(ROOT/'apps/api/.env').items()}
        settings.update({key:value for key,value in os.environ.items() if key in settings})
        if settings.get('SMTP_HOST')!='smtp.gmail.com' or settings.get('SMTP_USER')!=settings.get('SMTP_FROM'):
            raise ValueError('Controlled acceptance requires the configured Gmail self inbox')
        # Authenticate IMAP before sending; do not send if receipt cannot be checked.
        with imaplib.IMAP4_SSL('imap.gmail.com',993,timeout=20) as inbox:
            inbox.login(settings['SMTP_USER'],settings['SMTP_PASSWORD'])
            inbox.select('INBOX',readonly=True)
        result=subprocess.run(['node','--import','tsx','--input-type=module'],input=NODE,text=True,cwd=ROOT,capture_output=True,timeout=60,env={**os.environ,'DOTENV_CONFIG_QUIET':'true'})
        if result.returncode:
            raise ValueError('Controlled email send failed; private provider output withheld')
        receipts=json.loads(result.stdout.strip().splitlines()[-1])
        pending={row['messageId']:row['purpose'] for row in receipts}
        deadline=time.monotonic()+45
        with imaplib.IMAP4_SSL('imap.gmail.com',993,timeout=20) as inbox:
            inbox.login(settings['SMTP_USER'],settings['SMTP_PASSWORD'])
            while pending and time.monotonic()<deadline:
                inbox.select('INBOX',readonly=True)
                for message_id,purpose in list(pending.items()):
                    status,ids=inbox.search(None,'HEADER','Message-ID',f'"{message_id}"')
                    if status!='OK' or not ids[0]:
                        continue
                    _,parts=inbox.fetch(ids[0].split()[-1],'(BODY.PEEK[])')
                    raw=next(part[1] for part in parts if isinstance(part,tuple))
                    message=email.message_from_bytes(raw)
                    if message.get('Message-ID')!=message_id:
                        continue
                    senders=[(str(make_header(decode_header(name))), address) for name,address in getaddresses(message.get_all('From',[]))]
                    if senders!=[(email_brand(settings),settings['SMTP_FROM'])]:
                        raise ValueError('Controlled email sender branding mismatch')
                    if purpose!='status':
                        if matching_code(message,settings,settings['SMTP_USER'],purpose) is None:
                            raise ValueError('Controlled email recipient/purpose/body mismatch')
                    else:
                        subject=str(make_header(decode_header(message.get('Subject',''))))
                        if not subject.startswith(email_brand(settings)+':') or 'CONTROLLED-EMAIL-TEST' not in subject:
                            raise ValueError('Controlled status subject mismatch')
                        if settings['SMTP_USER'].lower() not in {addr.lower() for _,addr in getaddresses(message.get_all('To',[]))}:
                            raise ValueError('Controlled status recipient mismatch')
                        body=message.get_payload(decode=True).decode(message.get_content_charset() or 'utf-8')
                        if f'a {email_brand(settings)} status record' not in body:
                            raise ValueError('Controlled status body mismatch')
                    del pending[message_id]
                    print(f'PASS new {purpose} SMTP self-inbox receipt, configured sender and product; values withheld',flush=True)
                if pending:
                    time.sleep(3)
        if pending:
            raise ValueError('Controlled email inbox receipt timed out')
    except Exception:
        raise SystemExit('Controlled email acceptance failed; credentials, recipient, codes and provider errors withheld') from None
