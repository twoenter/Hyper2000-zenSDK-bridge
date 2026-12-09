// EDIT THIS CONFIGURATION BLOCK.
// Use the existing Zendure-HA entities; this flow does not create entities.
const prefix = 'hyper2000';
msg.cfg = {
    serial: 'YOUR_HYPER_SERIAL_NUMBER',
    maxCharge: 1200,
    maxDischarge: 1200,
    control: true, // false = read-only mode
    entities: {
        soc: `sensor.${prefix}_electric_level`,
        mode: `select.${prefix}_ac_mode`,
        input: `number.${prefix}_input_limit`,
        output: `number.${prefix}_output_limit`,
        minSoc: `number.${prefix}_min_soc`,
        maxSoc: `number.${prefix}_soc_set`,
        gridIn: `sensor.${prefix}_grid_input_power`,
        gridOut: `sensor.${prefix}_output_home_power`,
        batteryIn: `sensor.${prefix}_output_pack_power`,
        batteryOut: `sensor.${prefix}_pack_input_power`,
        solar: `sensor.${prefix}_solar_input_power`,
        temperature: `sensor.${prefix}_hyper_tmp`,
        voltage: `sensor.${prefix}_bat_volt`,
        chargeCap: `sensor.${prefix}_charge_limit`,
        dischargeCap: `sensor.${prefix}_inverse_max_power`,
        packCount: `sensor.${prefix}_pack_num`,
        fault: `sensor.${prefix}_fault_level`
    },
    // Optional expansion packs. Leave empty to report only total SOC and power.
    // Example: { serial: 'YOUR_PACK_SERIAL', prefix: 'sensor.your_pack_serial', packType: 70 }
    packs: []
};
return msg;
