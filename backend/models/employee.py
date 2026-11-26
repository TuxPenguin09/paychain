from enum import Enum

from pydantic import BaseModel, Field


class Region(str, Enum):
    """The 17 administrative regions used by the NWPC wage orders."""

    NCR = "NCR"
    CAR = "CAR"
    REGION_I = "I"
    REGION_II = "II"
    REGION_III = "III"
    REGION_IV_A = "IV-A"
    REGION_IV_B = "IV-B"
    REGION_V = "V"
    REGION_VI = "VI"
    REGION_VII = "VII"
    REGION_VIII = "VIII"
    REGION_IX = "IX"
    REGION_X = "X"
    REGION_XI = "XI"
    REGION_XII = "XII"
    REGION_XIII = "XIII"
    BARMM = "BARMM"


class AreaClass(str, Enum):
    """Domestic-worker wage orders use two area classes in some regions.

    ``CITIES`` covers cities and first-class municipalities; ``OTHER`` covers
    the remaining municipalities. Regions with a single rate accept either
    value and resolve to the same wage order.
    """

    CITIES = "cities"
    OTHER = "other"


class Employee(BaseModel):
    address: str = Field(..., description="Blockchain wallet address")
    name: str
    region: Region
    area_class: AreaClass = Field(
        AreaClass.CITIES,
        description="Wage-order area class for regions with two rate tiers",
    )
    monthly_wage: float = Field(..., gt=0, description="Monthly wage in PHP")
    tenure_months: int = Field(0, ge=0)
    has_13th_month: bool = True
    sss_paid: bool = True
    philhealth_paid: bool = True
    pagibig_paid: bool = True
    dispute_count: int = Field(0, ge=0)
    employment_months: int = Field(1, ge=1)


class EmployeeRiskFeatures(BaseModel):
    """Features extracted for Naive Bayes risk scoring."""

    region: int
    tenure_months: int
    monthly_wage: float
    dispute_count: int
    employment_months: int
    has_13th_month: bool
    sss_paid: bool
    philhealth_paid: bool
    pagibig_paid: bool
