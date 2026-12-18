"""Write cutouts/index.json: the TEAM/Name of every cutout, for the Card Shape Lab's check view."""
import json, os
# second copies saved under another spelling of a name, so cards find them either way; list each player once
ALIASES = {"WAS/Bub Carrington", "POR/Hansen Yang"}
L = sorted(f"{d.split(os.sep, 1)[1]}/{f[:-5]}" for d, _, F in os.walk("cutouts") for f in F if f.endswith(".webp"))
L = [k for k in L if k not in ALIASES]
json.dump(L, open("cutouts/index.json", "w"), separators=(",", ":"))
print(len(L), "cutouts listed")
