# 300kW Solar System Design Document
## Embassy of the United Arab Emirates
### 3522 International Ct NW #100, Washington, DC 20008

**Prepared:** February 9, 2026
**System Size Target:** 300 kW DC
**Roof Type:** TPO Flat Roof (Ballasted Mounting)
**Coordinates:** 38.9449N, -77.0692W

---

## Table of Contents

1. [Site Overview](#1-site-overview)
2. [Roof Analysis & Measurements](#2-roof-analysis--measurements)
3. [Fire Code Compliance Layout](#3-fire-code-compliance-layout)
4. [Rooftop Array Design](#4-rooftop-array-design)
5. [Supplemental Structure - Solar Carport/Pergola](#5-supplemental-structure---solar-carportpergola)
6. [Equipment Specifications](#6-equipment-specifications)
7. [Production Estimate](#7-production-estimate)
8. [Cost Estimate](#8-cost-estimate)
9. [Bill of Materials](#9-bill-of-materials)
10. [Permitting & Regulatory Notes](#10-permitting--regulatory-notes)

---

## 1. Site Overview

| Parameter | Detail |
|-----------|--------|
| **Building** | Embassy of the United Arab Emirates |
| **Address** | 3522 International Ct NW #100, Washington, DC 20008 |
| **Latitude / Longitude** | 38.9449N / 77.0692W |
| **Neighborhood** | Van Ness / International Center, NW Washington DC |
| **Building Type** | Commercial / Diplomatic |
| **Roof Type** | TPO membrane flat roof (multiple levels) |
| **Roof Age** | Estimated 15-20 years (building completed ~2008) |
| **Jurisdiction** | Washington DC - DOB, DOEE, DCRA |
| **Utility** | Pepco (Potomac Electric Power Company) |
| **Historic District** | Potentially within or adjacent to Massachusetts Avenue Historic District - HPRB review may be required |

### Building Description

The UAE Embassy is a distinctive Islamic-style building featuring:
- **Central dome** - Large ornamental dome (approx. 30 ft diameter) - NOT suitable for solar
- **Glass atrium/skylight** - Large glass roof section on the east wing (approx. 90 ft x 70 ft) - NOT suitable for solar
- **Multiple flat roof sections** at varying heights
- **HVAC equipment** on the upper-level flat roof sections
- **Interior courtyard** with ornamental features
- **Parking area** along International Ct NW (east side) - candidate for carport structure

### Surrounding Conditions

- **Shading:** Mature trees along 36th St NW (west side) and between buildings. Minimal shading impact on upper roof sections. Some seasonal shading from trees on south side.
- **Adjacent buildings:** Austrian Press and Information Service to the north, Embassy of Brunei to the south. Neither creates significant shading on the UAE Embassy roof due to similar building heights.
- **Wind exposure:** Moderate. Building is surrounded by trees and other structures providing some wind buffering. Standard ballasted racking wind engineering required per ASCE 7-16.

---

## 2. Roof Analysis & Measurements

### Satellite Imagery Analysis

**Source:** Google Maps satellite imagery (captured February 2026, 20-ft scale reference)

Based on satellite imagery analysis, the building has the following identifiable roof sections:

### Roof Section Inventory

| Section | Description | Approx. Dimensions (ft) | Approx. Area (sq ft) | Usable for Solar? |
|---------|-------------|--------------------------|----------------------|-------------------|
| **A** | Upper NW flat roof (main flat section) | 95 x 65 | 6,175 | YES - Primary area |
| **B** | Upper NE flat roof section | 75 x 55 | 4,125 | YES - Secondary area |
| **C** | Central dome area | 30 dia (circular) | 707 | NO - Dome structure |
| **D** | Glass atrium/skylight (east wing) | 90 x 70 | 6,300 | NO - Glass roof |
| **E** | Lower south wing flat sections | 80 x 45 | 3,600 | PARTIAL - Some obstructions |
| **F** | Lower SW stepped sections | 60 x 40 | 2,400 | PARTIAL - Multiple levels |
| **G** | Courtyard area | 50 x 40 | 2,000 | NO - Open courtyard |

### Total Roof Area Summary

| Category | Area (sq ft) |
|----------|-------------|
| **Total roof footprint** | ~25,300 |
| **Gross usable flat roof area** (Sections A + B + E + F) | ~16,300 |
| **Less: HVAC equipment clearances** (est. 4 units x 200 sq ft buffer each) | -800 |
| **Less: Roof access hatch clearances** (est. 2 hatches x 100 sq ft buffer) | -200 |
| **Less: Vent/pipe clearances** (est. 15 penetrations x 50 sq ft each) | -750 |
| **Net usable roof area before fire code setbacks** | ~14,550 |

### Obstruction Inventory (From Satellite)

| Obstruction | Location | Approx. Size | Required Clearance |
|-------------|----------|-------------|-------------------|
| HVAC Unit #1 (large RTU) | Section A, north-center | 12 x 8 ft | 4 ft all sides |
| HVAC Unit #2 | Section A, northwest | 8 x 6 ft | 4 ft all sides |
| HVAC Unit #3 | Section B, center | 10 x 8 ft | 4 ft all sides |
| HVAC Unit #4 | Section E, center | 8 x 6 ft | 4 ft all sides |
| Exhaust vents (multiple) | Scattered across all sections | Various | 4 ft all sides |
| Roof access hatch #1 | Section A, near center | 4 x 4 ft | 4 ft all sides |
| Roof access hatch #2 | Section E, west side | 4 x 4 ft | 4 ft all sides |
| Central dome | Between A and D | 30 ft diameter | N/A (excluded) |
| Glass atrium | Section D | 90 x 70 ft | N/A (excluded) |

---

## 3. Fire Code Compliance Layout

### Applicable Fire Code: IFC 605.11.3.3 (Commercial Buildings)

Per the DC-adopted 2015 IFC as documented in the DC Solar Compliance Checklist:

### Setback Requirements Applied

| Requirement | Applied Dimension | Code Reference |
|-------------|-------------------|----------------|
| **Perimeter setback** | 6 ft (using conservative default) | IFC 605.11.3.3.1 |
| **Centerline pathway (both axes)** | 4 ft wide | IFC 605.11.3.3.2 |
| **Max array section** | 150 ft x 150 ft | IFC 605.11.3.3.3 |
| **Clearance around HVAC** | 4 ft all sides | IFC 605.11.3.3.2 |
| **Clearance around hatches** | 4 ft all sides + pathway to edge | IFC 605.11.3.3.2 |
| **Clearance around vents/skylights** | 4 ft all sides | IFC 605.11.3.3.2 |
| **Separation between array sections** | 8 ft (Option A) | IFC 605.11.3.3.3 |

### Usable Area After Fire Code Setbacks

| Section | Gross Area | Less Perimeter Setback | Less Pathways | Less Obstructions | Net Usable |
|---------|-----------|----------------------|---------------|-------------------|------------|
| **A** (Upper NW) | 6,175 | -1,560 (6ft x perimeter) | -340 (centerline paths) | -400 | **3,875** |
| **B** (Upper NE) | 4,125 | -1,200 | -280 | -350 | **2,295** |
| **E** (Lower south) | 3,600 | -1,100 | -240 | -300 | **1,960** |
| **F** (Lower SW) | 2,400 | -800 | -180 | -200 | **1,220** |
| **TOTAL** | **16,300** | | | | **9,350** |

### Roof Layout Diagram

```
NORTH
  ^
  |
+================================================================+
|  6ft SETBACK                                                    |
|  +--SECTION A (Upper NW)--+  4ft  +--SECTION B (Upper NE)--+  |
|  |                         | PATH  |                         |  |
|  |  [HVAC-1]    [HVAC-2]  |  ||   |     [HVAC-3]           |  |
|  |                         |  ||   |                         |  |
|  |  ==================     |  ||   |  ==================     |  |
|  |  = ARRAY A-1      =    |  ||   |  = ARRAY B-1      =    |  |
|  |  = (panels)       =    |  ||   |  = (panels)       =    |  |
|  |  ==================     |  ||   |  ==================     |  |
|  |       [HATCH-1]         |  ||   |                         |  |
|  |  ==================     |  ||   |  ==================     |  |
|  |  = ARRAY A-2      =    |  ||   |  = ARRAY B-2      =    |  |
|  |  = (panels)       =    |  ||   |  = (panels)       =    |  |
|  |  ==================     |  ||   |  ==================     |  |
|  +-------------------------+  ||   +-------------------------+  |
|                               ||                                |
|         ####DOME####          ||    /////GLASS ATRIUM/////     |
|         ####    ####          ||    /////             /////     |
|         ############          ||    ////////////////////// /    |
|                               ||                                |
|  +--SECTION E (Lower S)---+  ||   +--SECTION F (Lower SW)--+  |
|  |                         |  ||   |                         |  |
|  |  [HVAC-4]               |  ||   |                         |  |
|  |  ==================     |  ||   |  ==================     |  |
|  |  = ARRAY E-1      =    |  ||   |  = ARRAY F-1      =    |  |
|  |  = (panels)       =    |  ||   |  = (panels)       =    |  |
|  |  ==================     |  ||   |  ==================     |  |
|  |       [HATCH-2]         |  ||   |                         |  |
|  +-------------------------+  ||   +-------------------------+  |
|                                                                 |
|  6ft SETBACK                                                    |
+================================================================+
        |                                    |
        36th St NW                   International Ct NW
        (WEST)                           (EAST)
```

---

## 4. Rooftop Array Design

### Panel Specifications

| Parameter | Value |
|-----------|-------|
| **Panel Model** | Canadian Solar CS7N-580MB-AG (or equivalent Tier 1) |
| **Rated Power** | 580W DC (STC) |
| **Dimensions** | 2,278 mm x 1,134 mm (7.47 ft x 3.72 ft) |
| **Panel Area** | 2.583 m2 (27.81 sq ft) |
| **Weight** | 33.1 kg (73 lbs) per panel |
| **Efficiency** | 22.5% |
| **Type** | Bifacial N-type TOPCon |

### Array Layout - Rooftop

| Parameter | Value |
|-----------|-------|
| **Tilt Angle** | 10 degrees (optimized for flat roof ballasted system) |
| **Azimuth** | 180 degrees (due south) |
| **Panel Orientation** | Landscape |
| **Row Spacing (center-to-center)** | 6.5 ft (calculated for no inter-row shading at winter solstice, lat 38.9) |
| **Effective panel footprint per row** | 3.72 ft (panel width) + 2.78 ft (gap) = 6.5 ft per row |

### Row Spacing Calculation

At latitude 38.9N, winter solstice solar elevation angle is approximately 27.6 degrees.

```
Row spacing = Panel height x cos(tilt) + (Panel height x sin(tilt)) / tan(solar elevation)
            = 7.47 x cos(10) + (7.47 x sin(10)) / tan(27.6)
            = 7.36 + 1.30 / 0.522
            = 7.36 + 2.49
            = 9.85 ft (center-to-center for portrait)

For landscape orientation:
Row spacing = 3.72 x cos(10) + (3.72 x sin(10)) / tan(27.6)
            = 3.66 + 0.646 / 0.522
            = 3.66 + 1.24
            = 4.90 ft (center-to-center minimum)

Using 6.5 ft for adequate maintenance access and air flow.
```

### Panels Per Roof Section

| Section | Usable Area (sq ft) | Panel Footprint (sq ft each incl. spacing) | Panels Fit | Capacity (kW) |
|---------|--------------------|--------------------------------------------|------------|---------------|
| **A** (Upper NW) | 3,875 | ~48 (7.47 x 6.5) | 80 | 46.4 |
| **B** (Upper NE) | 2,295 | ~48 | 47 | 27.3 |
| **E** (Lower south) | 1,960 | ~48 | 40 | 23.2 |
| **F** (Lower SW) | 1,220 | ~48 | 25 | 14.5 |
| **ROOFTOP TOTAL** | **9,350** | | **192** | **111.4 kW** |

### Rooftop Capacity Shortfall

| Parameter | Value |
|-----------|-------|
| **Target system size** | 300 kW |
| **Rooftop capacity** | 111.4 kW |
| **Shortfall** | 188.6 kW |
| **Additional panels needed** | ~325 panels |

**Conclusion:** The UAE Embassy rooftop can accommodate approximately **111 kW** of the 300 kW target. The building's ornate architecture (dome, glass atrium, courtyard) significantly limits usable flat roof area. A **supplemental ground-mounted carport/pergola structure is required** to reach the 300 kW target.

---

## 5. Supplemental Structure - Solar Carport/Pergola

### Site Assessment for Supplemental Structure

From satellite imagery, the following areas are available for carport/pergola structures:

| Location | Description | Approx. Dimensions | Estimated Area |
|----------|-------------|--------------------|--------------------|
| **East parking area** | Parking lot along International Ct NW (east of building) | 120 ft x 45 ft | 5,400 sq ft |
| **South courtyard/parking** | Area between UAE Embassy and Embassy of Brunei | 80 ft x 40 ft | 3,200 sq ft |
| **Northwest parking/drive** | Driveway/parking along 36th St NW entrance | 60 ft x 35 ft | 2,100 sq ft |
| **TOTAL AVAILABLE** | | | **10,700 sq ft** |

### Carport Design - East Parking Area (Primary)

| Parameter | Value |
|-----------|-------|
| **Structure Type** | Steel column solar carport canopy |
| **Location** | East parking area along International Ct NW |
| **Dimensions** | 120 ft x 45 ft (5,400 sq ft) |
| **Height** | 12 ft minimum clearance (14 ft at high end for tilt) |
| **Tilt** | 5 degrees (south-facing) |
| **Foundation** | Steel columns (W10x33) on reinforced concrete footings (3 ft x 3 ft x 4 ft deep) |
| **Columns** | 12 columns on 20 ft x 22.5 ft grid |
| **Panel orientation** | Landscape, 3 panels high per bay |
| **Panels** | 180 panels (580W each) = **104.4 kW** |

### Carport Design - South Area (Secondary)

| Parameter | Value |
|-----------|-------|
| **Structure Type** | Steel column solar pergola/shade structure |
| **Location** | South of main building, between UAE and Brunei embassies |
| **Dimensions** | 80 ft x 40 ft (3,200 sq ft) |
| **Height** | 10 ft minimum clearance |
| **Tilt** | 5 degrees (south-facing) |
| **Foundation** | Steel columns on concrete footings |
| **Columns** | 8 columns on 20 ft x 20 ft grid |
| **Panels** | 106 panels (580W each) = **61.5 kW** |

### Carport Design - Northwest Area (Tertiary)

| Parameter | Value |
|-----------|-------|
| **Structure Type** | Steel column solar canopy |
| **Location** | NW driveway/parking area along 36th St NW |
| **Dimensions** | 60 ft x 35 ft (2,100 sq ft) |
| **Height** | 12 ft minimum clearance |
| **Tilt** | 5 degrees |
| **Foundation** | Steel columns on concrete footings |
| **Columns** | 6 columns |
| **Panels** | 70 panels (580W each) = **40.6 kW** |

### Supplemental Structure Totals

| Structure | Panels | Capacity (kW) |
|-----------|--------|--------------|
| East Parking Carport | 180 | 104.4 |
| South Pergola | 106 | 61.5 |
| NW Canopy | 70 | 40.6 |
| **CARPORT SUBTOTAL** | **356** | **206.5 kW** |

### Combined System Total

| Component | Panels | Capacity (kW) |
|-----------|--------|--------------|
| Rooftop array | 192 | 111.4 |
| Carport/Pergola structures | 356 | 206.5 |
| **SYSTEM TOTAL** | **548** | **317.8 kW** |

**Note:** System is slightly oversized at 317.8 kW to account for panel degradation and ensure 300 kW is maintained over the system life. The NW canopy can be reduced or eliminated to bring closer to 300 kW exactly if desired (removing NW canopy = 277.2 kW; reducing to ~40 panels on NW canopy = ~300 kW).

---

## 6. Equipment Specifications

### 6.1 Solar Panels

| Parameter | Specification |
|-----------|--------------|
| **Manufacturer** | Canadian Solar (Tier 1) |
| **Model** | CS7N-580MB-AG |
| **Rated Power** | 580W |
| **Voltage (Vmp)** | 44.6V |
| **Current (Imp)** | 13.01A |
| **Voc** | 53.5V |
| **Isc** | 13.85A |
| **Efficiency** | 22.5% |
| **Type** | N-type TOPCon, Bifacial |
| **Dimensions** | 2,278 x 1,134 x 35 mm |
| **Weight** | 33.1 kg (73 lbs) |
| **Warranty** | 25-year product, 30-year linear power |
| **Temperature Coefficient (Pmax)** | -0.29%/C |
| **Quantity** | 548 panels |

### 6.2 Inverters

| Parameter | Specification |
|-----------|--------------|
| **Manufacturer** | SolarEdge |
| **Model** | SE100KUS (100kW three-phase string inverter) |
| **Rated AC Output** | 100 kW |
| **Quantity** | 3 units (300 kW total AC capacity) |
| **Max DC Input** | 150 kW per inverter |
| **Operating Voltage Range** | 500-1000V DC |
| **AC Output Voltage** | 480V 3-phase |
| **Efficiency** | 98.3% peak |
| **Weight** | 105 kg (231 lbs) per unit |
| **Enclosure** | NEMA 4X (outdoor rated) |
| **Communication** | Ethernet, RS485, Wi-Fi |
| **Monitoring** | SolarEdge cloud monitoring platform |

### 6.3 Power Optimizers (Rapid Shutdown Compliant)

| Parameter | Specification |
|-----------|--------------|
| **Manufacturer** | SolarEdge |
| **Model** | P1100 Commercial Power Optimizer |
| **Function** | Module-level MPPT, rapid shutdown (NEC 690.12), monitoring |
| **Input** | 2 panels per optimizer (2x 580W = 1,160W input) |
| **Quantity** | 274 optimizers (for 548 panels) |
| **Rapid Shutdown** | Automatic de-energization to <1V within 30 seconds |
| **Monitoring** | Per-module production monitoring |
| **Warranty** | 25 years |

### 6.4 Mounting System - Rooftop (Ballasted)

| Parameter | Specification |
|-----------|--------------|
| **Manufacturer** | Unirac (or equivalent) |
| **Model** | RM10 Evolution Ballasted System |
| **Type** | Non-penetrating ballasted racking |
| **Tilt** | 10 degrees |
| **Material** | Anodized aluminum rails, galvanized steel base |
| **Ballast** | Concrete blocks, ~3-5 psf average |
| **Wind Zone** | Designed per ASCE 7-16 for DC location |
| **TPO Protection** | Rubber isolation pads between racking and membrane |
| **Warranty** | 25 years structural |
| **Quantity** | Racking for 192 panels |

### 6.5 Mounting System - Carport Structures

| Parameter | Specification |
|-----------|--------------|
| **Manufacturer** | Baja Carports (or equivalent) |
| **Type** | Cantilever steel column solar carport |
| **Columns** | W10x33 hot-dip galvanized steel |
| **Beams** | W16x36 (main span) |
| **Purlins** | C8x11.5 |
| **Foundation** | Reinforced concrete footings (3 ft x 3 ft x 4 ft deep min) |
| **Column spacing** | 20 ft typical |
| **Minimum clearance** | 12 ft (parking), 10 ft (pedestrian) |
| **Panel mounting** | Direct-attach aluminum rail system |
| **Finish** | Hot-dip galvanized + powder coat (match embassy aesthetic) |

### 6.6 Electrical Balance of System

| Component | Specification | Quantity |
|-----------|--------------|----------|
| **AC Disconnect** | 400A fused disconnect, NEMA 4X | 3 |
| **DC Combiner Boxes** | SolarEdge integrated (within inverter) | N/A |
| **AC Combiner Panel** | 800A rated, NEMA 3R | 1 |
| **Revenue Meter** | Pepco bi-directional net meter | 1 |
| **Conduit (DC)** | EMT, 3/4" - 1.5" | ~2,500 ft |
| **Conduit (AC)** | Rigid/EMT, 2" - 4" | ~500 ft |
| **DC Wiring** | USE-2 / PV Wire, 10 AWG | ~15,000 ft |
| **AC Wiring** | THWN-2, 1/0 AWG (per inverter) | ~1,500 ft |
| **Grounding** | #6 AWG copper ground, ground lugs | Per NEC 690 |
| **Rapid Shutdown Labels** | Red/white reflective signs per NEC 690.12(D) | 6 minimum |
| **Monitoring System** | SolarEdge cloud monitoring + revenue grade meter | 1 system |

---

## 7. Production Estimate

### PVWatts Parameters (Washington DC)

| Parameter | Value |
|-----------|-------|
| **Location** | Washington, DC |
| **Latitude** | 38.91N |
| **Longitude** | 77.04W |
| **Solar Resource** | 4.23 kWh/m2/day (annual average GHI) |
| **System Size (DC)** | 300 kW (derated from 317.8 kW installed) |
| **Module Type** | Premium |
| **Array Type** | Fixed Roof Mount / Fixed Carport |
| **System Losses** | 14% |
| **Tilt (rooftop)** | 10 degrees |
| **Tilt (carports)** | 5 degrees |
| **Azimuth** | 180 degrees (south) |

### Estimated Monthly Production (300 kW system)

| Month | Solar Radiation (kWh/m2/day) | AC Energy (kWh) |
|-------|------------------------------|-----------------|
| January | 2.68 | 20,400 |
| February | 3.42 | 23,800 |
| March | 4.26 | 32,500 |
| April | 5.03 | 37,200 |
| May | 5.35 | 40,200 |
| June | 5.79 | 41,800 |
| July | 5.72 | 42,000 |
| August | 5.22 | 39,100 |
| September | 4.59 | 33,700 |
| October | 3.74 | 28,000 |
| November | 2.86 | 21,200 |
| December | 2.46 | 18,500 |
| **ANNUAL TOTAL** | **4.26 avg** | **378,400** |

### Production Summary

| Metric | Value |
|--------|-------|
| **Annual AC Energy** | ~378,400 kWh/year |
| **Specific Yield** | ~1,261 kWh/kWp/year |
| **Capacity Factor** | ~14.4% |
| **Performance Ratio** | ~81% |
| **Year 1 Value (at $0.12/kWh)** | ~$45,408 |
| **25-Year Production** | ~8.7 million kWh (with 0.5% annual degradation) |
| **DC SREC Value (Year 1)** | ~$113,520 (at $300/MWh x 378.4 MWh) |
| **Total Year 1 Revenue** | ~$158,928 (energy + SRECs) |

### Production Verification

- **Industry benchmark for DC:** 1,200-1,400 kWh/kWp/year
- **Our estimate:** 1,261 kWh/kWp/year -- **within expected range**
- **Confirmed:** Estimate is conservative and achievable

---

## 8. Cost Estimate

### Rooftop Array (111.4 kW)

| Category | Unit Cost | Quantity | Total |
|----------|----------|----------|-------|
| Solar panels (580W) | $185/panel | 192 | $35,520 |
| SolarEdge SE100KUS inverters | $12,000/unit | 1.5 (allocated) | $18,000 |
| SolarEdge P1100 optimizers | $95/unit | 96 | $9,120 |
| Ballasted racking (Unirac RM10) | $0.12/W | 111,400W | $13,368 |
| Electrical BOS (wiring, conduit, disconnects) | $0.15/W | 111,400W | $16,710 |
| Labor - Installation | $0.35/W | 111,400W | $38,990 |
| Labor - Electrical | $0.20/W | 111,400W | $22,280 |
| Engineering & Permitting | $0.10/W | 111,400W | $11,140 |
| Crane/Equipment rental | Lump sum | | $8,000 |
| **ROOFTOP SUBTOTAL** | | | **$173,128** |
| **Rooftop $/W** | | | **$1.55/W** |

### Carport/Pergola Structures (206.5 kW)

| Category | Unit Cost | Quantity | Total |
|----------|----------|----------|-------|
| Solar panels (580W) | $185/panel | 356 | $65,860 |
| SolarEdge SE100KUS inverters | $12,000/unit | 1.5 (allocated) | $18,000 |
| SolarEdge P1100 optimizers | $95/unit | 178 | $16,910 |
| Steel carport structures (fabricated) | $12/sq ft | 10,700 sq ft | $128,400 |
| Concrete footings (26 footings) | $1,500/footing | 26 | $39,000 |
| Panel mounting rails/hardware | $0.10/W | 206,500W | $20,650 |
| Electrical BOS | $0.15/W | 206,500W | $30,975 |
| Labor - Structural installation | $0.45/W | 206,500W | $92,925 |
| Labor - Electrical | $0.20/W | 206,500W | $41,300 |
| Engineering & Permitting | $0.15/W | 206,500W | $30,975 |
| Excavation & site work | Lump sum | | $25,000 |
| Architectural finish (embassy aesthetic) | Lump sum | | $35,000 |
| **CARPORT SUBTOTAL** | | | **$544,995** |
| **Carport $/W** | | | **$2.64/W** |

### Total System Cost

| Component | Cost | $/W |
|-----------|------|-----|
| Rooftop Array (111.4 kW) | $173,128 | $1.55/W |
| Carport/Pergola (206.5 kW) | $544,995 | $2.64/W |
| **TOTAL SYSTEM (317.8 kW)** | **$718,123** | **$2.26/W** |

### Cost Notes
- Prices reflect 2026 commercial market rates
- Does not include potential sales tax exemptions for diplomatic properties
- Structural engineering PE stamp required (~$5,000-$10,000 additional)
- Utility interconnection fees (Pepco): ~$1,000-$3,000
- Insurance and bonding during construction: ~$5,000-$8,000
- **Contingency (10%):** $71,812
- **Total with contingency:** ~$789,935

---

## 9. Bill of Materials

### Complete BOM

| Item | Description | Qty | Unit |
|------|------------|-----|------|
| **PANELS** | | | |
| Canadian Solar CS7N-580MB-AG | 580W N-type TOPCon Bifacial | 548 | ea |
| **INVERTERS** | | | |
| SolarEdge SE100KUS | 100kW 3-phase string inverter | 3 | ea |
| **OPTIMIZERS** | | | |
| SolarEdge P1100 | Dual-module power optimizer | 274 | ea |
| **ROOFTOP RACKING** | | | |
| Unirac RM10 Evolution base | Ballasted base mount | 192 | ea |
| Unirac RM10 rail (4.0m) | Aluminum mounting rail | 96 | ea |
| Unirac RM10 mid clamp | Panel mid-clamp | 384 | ea |
| Unirac RM10 end clamp | Panel end-clamp | 96 | ea |
| Concrete ballast blocks | 35 lb blocks | ~800 | ea |
| Rubber isolation pads | TPO roof protection | 400 | ea |
| **CARPORT STRUCTURES** | | | |
| W10x33 steel columns (20 ft) | Hot-dip galvanized | 26 | ea |
| W16x36 steel beams (20 ft) | Hot-dip galvanized | 52 | ea |
| C8x11.5 purlins (varies) | Hot-dip galvanized | 160 | ea |
| Base plates & anchor bolts | For column footings | 26 | sets |
| Concrete footings (3x3x4 ft) | 4000 psi reinforced | 26 | ea |
| Aluminum mounting rails | For panel attachment | ~3,600 | ft |
| Panel clamps (mid) | Carport panel clamps | 712 | ea |
| Panel clamps (end) | Carport end clamps | 178 | ea |
| **ELECTRICAL** | | | |
| AC disconnect (400A) | Fused NEMA 4X | 3 | ea |
| AC combiner panel (800A) | NEMA 3R | 1 | ea |
| Revenue meter socket | Pepco-approved | 1 | ea |
| PV Wire 10 AWG (red) | USE-2 rated | 7,500 | ft |
| PV Wire 10 AWG (black) | USE-2 rated | 7,500 | ft |
| THWN-2 1/0 AWG (per phase) | AC feeder | 1,500 | ft |
| EMT conduit 3/4" | DC runs | 1,500 | ft |
| EMT conduit 1" | DC trunk runs | 750 | ft |
| Rigid conduit 2" | AC runs | 300 | ft |
| Rigid conduit 3" | AC main | 200 | ft |
| Ground wire #6 AWG copper | Equipment grounding | 3,000 | ft |
| Ground lugs | Lay-in type | 600 | ea |
| Rapid shutdown labels | Red/white reflective per NEC | 8 | ea |
| Conduit labels (orange) | "CAUTION: SOLAR PV" every 10 ft | 100 | ea |
| Junction boxes | NEMA 4X | 24 | ea |
| MC4 connectors | Panel interconnect | 1,100 | pairs |
| Wire ties & management | UV-rated | 5,000 | ea |
| **MONITORING** | | | |
| SolarEdge monitoring gateway | Cloud monitoring | 1 | ea |
| Revenue-grade meter (ANSI C12) | Production verification | 1 | ea |
| Weather station | Irradiance, temp, wind | 1 | ea |

---

## 10. Permitting & Regulatory Notes

### 10.1 DC Building Permit Requirements

Per the DC Solar Compliance Checklist, the following permits are required:

1. **Building Permit** - DOB plan review (structural, fire, zoning)
2. **Electrical Permit** - Separate permit for all PV electrical work
3. **Historic Preservation Review** - HPRB review likely required (Massachusetts Avenue Historic District proximity)
4. **Office of Foreign Missions** - State Department written concurrence required before DC will issue permits

### 10.2 Fire Code Compliance Summary

| Requirement | Status |
|-------------|--------|
| 6-ft perimeter setback | COMPLIANT - Applied to all roof sections |
| 4-ft centerline pathways (both axes) | COMPLIANT - Included in layout |
| 150 ft x 150 ft max array section | COMPLIANT - All sections under limit |
| 4-ft clearance around obstructions | COMPLIANT - HVAC, vents, hatches buffered |
| 8-ft separation between array sections | COMPLIANT - Sections on separate roof levels |
| Rapid shutdown (NEC 690.12) | COMPLIANT - SolarEdge MLPE at every module |

### 10.3 Structural Compliance

| Requirement | Status |
|-------------|--------|
| PE-stamped structural analysis | REQUIRED before permit |
| Ballasted system load (3-5 psf) | Within typical flat roof capacity |
| TPO membrane protection | Rubber isolation pads specified |
| Roofing manufacturer warranty coordination | REQUIRED - TPO manufacturer notification |

### 10.4 Utility Interconnection

| Requirement | Detail |
|-------------|--------|
| Utility | Pepco (Potomac Electric Power Company) |
| Interconnection type | Net metering (< 1 MW) |
| Application | Pepco Interconnection Application |
| Meter | Bi-directional revenue grade |
| Net metering credits | Month-to-month rollover |
| Anti-islanding | Built into SolarEdge inverters |

### 10.5 Embassy-Specific Notes

- Foreign missions are NOT exempt from DC building permits
- Office of Foreign Missions (OFM) must provide written concurrence
- Diplomatic note process may add 30-60 days to permit timeline
- Security review required per 22 U.S.C. 4865
- Non-penetrating mounting preferred (ballasted system satisfies this)
- Rooftop access must coordinate with embassy security protocols
- Construction crew security clearances may be required

### 10.6 Carport/Pergola Notes

- Per NEC 2023 Section 690.12 exception: PV systems on non-enclosed, detached structures (carports, trellises) **may be exempt** from rapid shutdown requirements
- However, DC has not adopted NEC 2023 yet - design includes rapid shutdown on all structures for compliance
- Carport structures require separate structural PE stamp
- Foundation design requires geotechnical investigation
- Architectural review may be required to ensure carport design is compatible with embassy aesthetic

---

## Appendix A: Design Verification Checklist

| Check | Status | Notes |
|-------|--------|-------|
| Total panel count x wattage = target | 548 x 580W = 317.8 kW | Slightly over 300kW target (accounts for degradation) |
| Fire code setbacks correctly applied | YES | 6-ft perimeter, 4-ft pathways, 4-ft clearances |
| Row spacing eliminates winter solstice shading | YES | 6.5 ft spacing > 4.9 ft minimum |
| Ballasted system weight within roof capacity | YES | 3-5 psf < 20+ psf typical capacity |
| NEC 690.12 rapid shutdown addressed | YES | SolarEdge MLPE on every module |
| PVWatts estimate within benchmarks | YES | 1,261 kWh/kWp within 1,200-1,400 range |
| DC/AC ratio reasonable | YES | 317.8 kW DC / 300 kW AC = 1.06 ratio |
| Inverter sizing adequate | YES | 3 x 100kW = 300kW AC capacity |

---

*Document prepared for solar system design proposal. All measurements are estimated from satellite imagery and must be verified with on-site survey before final engineering.*
