# Pack telemetry editor type fix — flow 0.3.1

In **Build SolarFlow report from Hyper entities**, locate the expansion-pack field loop. Replace only the inner block from `let val=read(...)` through `out[field]=val;` with the following code. Keep the surrounding `for` loop and the rest of the function, including your chosen product identity.

```javascript
const rawValue = read(s, b.prefix + '_' + suffix, false);
if (rawValue === undefined) continue;
if (field === 'state') {
    const stateCodes = new Map([
        ['standby', 0], ['charging', 1], ['discharging', 2]
    ]);
    const stateCode = stateCodes.get(rawValue.toLowerCase()) ?? Number(rawValue);
    if ([0, 1, 2].includes(stateCode)) out[field] = stateCode;
    continue;
}
let numericValue = Number(num(s, b.prefix + '_' + suffix));
if (field === 'maxTemp') numericValue = Math.round(numericValue * 10 + 2731);
if (['totalVol', 'minVol', 'maxVol'].includes(field)) {
    const unit = s[b.prefix + '_' + suffix]?.attributes?.unit_of_measurement;
    if (unit === 'V') numericValue = Math.round(numericValue * 100);
    else if (unit === 'mV') numericValue = Math.round(numericValue / 10);
    else fail(503, 'Check the voltage unit of ' + b.prefix + '_' + suffix);
}
out[field] = numericValue;
```

The raw reading stays a string for state labels; `numericValue` is explicitly a number for temperature and voltage arithmetic. The existing conversions and numeric JSON output are preserved.

Click Done and Deploy. You do not need to replace the Configuration node, pack list, product name or bridge add-on.

22 generated-flow tests pass, including text/numeric pack states, negative temperatures, zero power, V/mV conversions and invalid telemetry. The editor itself was not run in the preparation environment.
