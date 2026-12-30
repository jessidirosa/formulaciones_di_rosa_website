export const LAB="/admin/laboratorio"
export const hrefLab=(vista:string,extra:Record<string,string|undefined>={})=>LAB+"?"+new URLSearchParams(Object.entries({vista,...extra}).filter((entry):entry is [string,string]=>!!entry[1])).toString()
