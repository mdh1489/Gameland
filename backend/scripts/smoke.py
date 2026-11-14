"""Simulates multiple users; never run against production. Requires a running local API."""
import os
import secrets
import httpx

URL=os.getenv('API_URL','http://localhost:8000')


def client_user(client, name):
    email=f'{name.lower()}-{secrets.token_hex(4)}@example.test'
    res=client.post('/auth/register',json={'email':email,'display_name':name,'password':'testing-password-123'})
    res.raise_for_status()
    return {'Authorization':'Bearer '+res.json()['access_token']}


def request(client,method,url,headers,body=None):
    res=client.request(method,url,headers=headers,json=body)
    if res.status_code>=400:
        print(method,url,res.status_code,res.text)
    res.raise_for_status()
    return res.json() if res.content else None


def main():
    with httpx.Client(base_url=URL,timeout=10) as c:
        a,b,d=(client_user(c,n) for n in ['Alice','Bob','Diana'])
        for h in [a,b,d]:
            request(c,'PATCH','/me/settings',h,{'sharing_enabled':True,'proximity_alerts_enabled':True,'alert_radius_m':60.96})
        # Point near Lexington, NC; first two locations ~22m apart, third ~400m.
        request(c,'PUT','/me/location',a,{'latitude':35.823,'longitude':-80.253,'accuracy_m':5})
        request(c,'PUT','/me/location',b,{'latitude':35.8232,'longitude':-80.253,'accuracy_m':5})
        request(c,'PUT','/me/location',d,{'latitude':35.827,'longitude':-80.253,'accuracy_m':5})
        near=request(c,'GET','/users/nearby?radius_m=2000',a)
        assert len(near['users'])==2,near
        alerts=request(c,'GET','/alerts',a)
        assert any(r['other_name']=='Bob' for r in alerts),alerts
        print('Nearby + alert checks passed')
        bob_id=request(c,'GET','/me',b)['id']
        a_id=request(c,'GET','/me',a)['id']
        chat=request(c,'POST','/chats/request',a,{'other_user_id':bob_id})
        assert chat['status']=='pending'
        request(c,'POST',f"/chats/{chat['id']}/decision",b,{'action':'accept'})
        sent=request(c,'POST',f"/chats/{chat['id']}/messages",a,{'body':'Hello from the API smoke test'})
        messages=request(c,'GET',f"/chats/{chat['id']}/messages",b)
        assert sent['id']==messages[-1]['id']
        request(c,'POST',f'/users/{bob_id}/block',a)
        assert len(request(c,'GET','/users/nearby',a)['users'])==1
        request(c,'PATCH','/me/settings',a,{'sharing_enabled':False})
        print('Chat + blocking + stop-sharing checks passed')
        print('All smoke tests passed.')

if __name__=='__main__':main()
