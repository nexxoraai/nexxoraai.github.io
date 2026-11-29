import json
import urllib.request
from decimal import Decimal

MINT = "CqFXY3ZCfQLZxV1or1vpbTTPbRaVYNtCtT8TSLXQvC8F"
EXCLUDED = {
    "long_term_lock": "A1Wt9XteBeRnhBcgfQX1xMN3TqPDLCh7hdvb4NrRyXtt",
    "founder_lock": "EpSNJ9V5kdesirBqfd6BFz2SGdRF6FmmUK1GPdQrtfYp",
    "development_lock": "2KukVJTGeVpASeAHPauqcCYRfdHBSLpekfaB4HECidWJ",
    "treasury": "5mvwEeoDWK4MM38AYsVdBgcLn9td9cbaL1BLJSGR6MUX",
}

def rpc(method, params):
    req = urllib.request.Request("https://api.mainnet-beta.solana.com", data=json.dumps({"jsonrpc":"2.0","id":1,"method":method,"params":params}).encode(), headers={"Content-Type":"application/json"})
    with urllib.request.urlopen(req, timeout=30) as response:
        result = json.load(response)
    if "error" in result:
        raise RuntimeError(result["error"])
    return result["result"]

def main():
    supply = rpc("getTokenSupply", [MINT, {"commitment":"finalized"}])["value"]
    assert supply["decimals"] == 6
    accounts = rpc("getMultipleAccounts", [list(EXCLUDED.values()), {"encoding":"jsonParsed","commitment":"finalized"}])["value"]
    balances = {}
    for label, account in zip(EXCLUDED, accounts):
        if account is None:
            raise RuntimeError("Missing account: " + label)
        info = account["data"]["parsed"]["info"]
        assert info["mint"] == MINT and info["tokenAmount"]["decimals"] == 6
        balances[label] = int(info["tokenAmount"]["amount"])
    total = int(supply["amount"])
    candidate = total - sum(balances.values())
    assert 0 <= candidate <= total
    print(json.dumps({"totalSupply":str(Decimal(total)/1000000),"excludedBalances":{k:str(Decimal(v)/1000000) for k,v in balances.items()},"candidateCirculatingSupply":str(Decimal(candidate)/1000000)}, indent=2))

if __name__ == "__main__":
    main()
