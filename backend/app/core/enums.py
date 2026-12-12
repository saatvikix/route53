from enum import Enum


class ZoneType(str, Enum):
    PUBLIC = "public"
    PRIVATE = "private"


class ZoneTier(str, Enum):
    STANDARD = "standard"
    ADVANCED = "advanced"


class RecordType(str, Enum):
    A = "A"
    AAAA = "AAAA"
    CAA = "CAA"
    CNAME = "CNAME"
    DS = "DS"
    MX = "MX"
    NAPTR = "NAPTR"
    NS = "NS"
    PTR = "PTR"
    SOA = "SOA"
    SPF = "SPF"
    SRV = "SRV"
    SSHFP = "SSHFP"
    SVCB = "SVCB"
    HTTPS = "HTTPS"
    TLSA = "TLSA"
    TXT = "TXT"


class RoutingPolicy(str, Enum):
    SIMPLE = "simple"
    WEIGHTED = "weighted"
    LATENCY = "latency"
    FAILOVER = "failover"
    GEOLOCATION = "geolocation"
    GEOPROXIMITY = "geoproximity"
    MULTIVALUE = "multivalue"
    IP_BASED = "ip-based"
    AZ_AFFINITY = "az_affinity"
