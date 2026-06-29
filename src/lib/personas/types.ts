export interface Persona {
  id: string
  age: number
  sex: string
  province: string
  district: string | null
  occupation: string | null
  maritalStatus: string | null
  familyType: string | null
  personaConcise: string
  personaFull: string
}

export interface SegmentFilter {
  ageMin?: number
  ageMax?: number
  sex?: string
  provinces?: string[]
  occupations?: string[]
  maritalStatuses?: string[]
}
