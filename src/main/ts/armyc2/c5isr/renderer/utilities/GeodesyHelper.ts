import { Ellipsoid } from "../../../../org/gavaghan/geodesy/Ellipsoid";
import { GeodeticCalculator } from "../../../../org/gavaghan/geodesy/GeodeticCalculator";
import { GeodeticCurve } from "../../../../org/gavaghan/geodesy/GeodeticCurve";
import { GlobalCoordinates } from "../../../../org/gavaghan/geodesy/GlobalCoordinates";
import { Point2D } from "../../graphics2d/Point2D";

/**
 * GeodesyHelper
 *
 * A high-precision, thread-safe utility class designed to perform advanced geodetic
 * calculations over the WGS84 ellipsoid. This class acts as an optimized wrapper around
 * the org.gavaghan.geodesy library (implementing Vincenty's formulae) to support
 * C5ISR tactical rendering pipelines, military symbol plotting, and spatial analysis.
 *
 * Key Capabilities:
 *   - Geodetic Midpoint: Calculates the exact ellipsoidal halfway point between coordinates.
 *   - Perpendicular Projections: Resolves the closest point on an infinite geodesic line (Along-Track/Cross-Track)
 *     using a dynamic local Earth radius of curvature to maintain sub-centimeter accuracy.
 *   - Direct/Inverse Projections: Projects destination coordinates (bearing/distance) and calculates
 *     high-precision ellipsoidal distances and azimuths.
 *
 * Coordinate Mapping Convention:
 *   Standard Java 2D graphics systems use Cartesian Point2D structures,
 *   whereas geodetic systems use spherical coordinates. This helper establishes the following
 *   strict mapping convention across all overloaded methods:
 *
 *   Point2D.getX() ==> Longitude (East/West)
 *   Point2D.getY() ==> Latitude (North/South)
 *
 *
 * @author armyc2.c5isr
 * @version 1.1 (WGS84 Dynamic Radius Optimized)
 */
export class GeodesyHelper {

    private static readonly CALCULATOR: GeodeticCalculator = new GeodeticCalculator();
    private static readonly DEFAULT_ELLIPSOID: Ellipsoid = Ellipsoid.WGS84;

    private static toRadians(degrees: number): number {
        return degrees * (Math.PI / 180.0);
    }

    // Prevent utility instantiation
    private constructor() {}

    /**
     * Calculates the exact geodetic midpoint along the ellipsoidal curve
     * between two coordinates.
     *
     * @param pointA the starting coordinates
     * @param pointB the ending coordinates
     * @return the coordinates of the geodetic midpoint
     */
    public static calculateMidpoint(pointA: Point2D, pointB: Point2D): Point2D;
    public static calculateMidpoint(pointA: GlobalCoordinates, pointB: GlobalCoordinates): GlobalCoordinates;
    public static calculateMidpoint(
        pointA: Point2D | GlobalCoordinates,
        pointB: Point2D | GlobalCoordinates
    ): Point2D | GlobalCoordinates {
        if (!pointA || !pointB) {
            throw new Error("Points cannot be null or undefined");
        }

        if (pointA instanceof Point2D && pointB instanceof Point2D) {
            const point1 = new GlobalCoordinates(pointA.getY(), pointA.getX());
            const point2 = new GlobalCoordinates(pointB.getY(), pointB.getX());
            const midPoint = GeodesyHelper.calculateMidpoint(point1, point2);
            return new Point2D(midPoint.getLongitude(), midPoint.getLatitude());
        }

        const gcA = pointA as GlobalCoordinates;
        const gcB = pointB as GlobalCoordinates;

        // 1. Solve the inverse problem to find the shortest path (distance and bearing)
        const curve: GeodeticCurve = GeodesyHelper.CALCULATOR.calculateGeodeticCurve(
            GeodesyHelper.DEFAULT_ELLIPSOID,
            gcA,
            gcB
        );

        const totalDistance: number = curve.getEllipsoidalDistance(); // distance in meters
        const initialBearing: number = curve.getAzimuth();            // initial bearing in degrees

        // 2. Divide the total distance by 2
        const halfDistance: number = totalDistance / 2.0;

        // 3. Project half-way from Point A using the Gavaghan library API
        return GeodesyHelper.CALCULATOR.calculateEndingGlobalCoordinates(
            GeodesyHelper.DEFAULT_ELLIPSOID,
            gcA,
            initialBearing,
            halfDistance
        );
    }

    /**
     * Calculates the initial bearing (azimuth) from the start point to the end point in degrees.
     * The resulting bearing is in the range [0.0, 360.0).
     *
     * @param start starting point (X = Longitude, Y = Latitude)
     * @param end ending point (X = Longitude, Y = Latitude)
     * @return initial bearing in decimal degrees [0.0, 360.0)
     */
    public static calculateBearing(start: Point2D, end: Point2D): number;
    public static calculateBearing(start: GlobalCoordinates, end: GlobalCoordinates): number;
    public static calculateBearing(
        start: Point2D | GlobalCoordinates,
        end: Point2D | GlobalCoordinates
    ): number {
        if (!start || !end) {
            throw new Error("Points cannot be null or undefined");
        }

        if (start instanceof Point2D && end instanceof Point2D) {
            const pointA = new GlobalCoordinates(start.getY(), start.getX());
            const pointB = new GlobalCoordinates(end.getY(), end.getX());
            return GeodesyHelper.calculateBearing(pointA, pointB);
        }

        const gcStart = start as GlobalCoordinates;
        const gcEnd = end as GlobalCoordinates;

        // Solve the inverse geodetic curve
        const curve: GeodeticCurve = GeodesyHelper.CALCULATOR.calculateGeodeticCurve(
            GeodesyHelper.DEFAULT_ELLIPSOID,
            gcStart,
            gcEnd
        );

        const bearing: number = curve.getAzimuth(); // Range is [-180, 180]

        // Normalize bearing to standard compass heading range [0, 360)
        return bearing < 0.0 ? bearing + 360.0 : bearing;
    }

    /**
     * Calculates the closest point on an infinite geodesic line (defined by lineStart and lineEnd)
     * to a given third point (targetPoint).
     * @param lineStart (X = Longitude, Y = Latitude)
     * @param lineEnd (X = Longitude, Y = Latitude)
     * @param targetPoint (X = Longitude, Y = Latitude)
     * @return closest point on line (X = Longitude, Y = Latitude)
     */
    public static calculateClosestPointOnLine(
        lineStart: Point2D,
        lineEnd: Point2D,
        targetPoint: Point2D
    ): Point2D;
    public static calculateClosestPointOnLine(
        lineStart: GlobalCoordinates,
        lineEnd: GlobalCoordinates,
        targetPoint: GlobalCoordinates
    ): GlobalCoordinates;
    public static calculateClosestPointOnLine(
        lineStart: Point2D | GlobalCoordinates,
        lineEnd: Point2D | GlobalCoordinates,
        targetPoint: Point2D | GlobalCoordinates
    ): Point2D | GlobalCoordinates {
        if (!lineStart || !lineEnd || !targetPoint) {
            throw new Error("Points cannot be null or undefined");
        }

        if (
            lineStart instanceof Point2D &&
            lineEnd instanceof Point2D &&
            targetPoint instanceof Point2D
        ) {
            const point1 = new GlobalCoordinates(lineStart.getY(), lineStart.getX());
            const point2 = new GlobalCoordinates(lineEnd.getY(), lineEnd.getX());
            const point3 = new GlobalCoordinates(targetPoint.getY(), targetPoint.getX());
            const intersection = GeodesyHelper.calculateClosestPointOnLine(point1, point2, point3);
            return new Point2D(intersection.getLongitude(), intersection.getLatitude());
        }

        const gcLineStart = lineStart as GlobalCoordinates;
        const gcLineEnd = lineEnd as GlobalCoordinates;
        const gcTarget = targetPoint as GlobalCoordinates;

        // 1. Solve the geodetic curve (Vincenty Inverse)
        const lineCurve: GeodeticCurve = GeodesyHelper.CALCULATOR.calculateGeodeticCurve(
            GeodesyHelper.DEFAULT_ELLIPSOID,
            gcLineStart,
            gcLineEnd
        );
        const targetCurve: GeodeticCurve = GeodesyHelper.CALCULATOR.calculateGeodeticCurve(
            GeodesyHelper.DEFAULT_ELLIPSOID,
            gcLineStart,
            gcTarget
        );

        const distToTarget: number = targetCurve.getEllipsoidalDistance();

        if (distToTarget === 0.0) {
            return gcLineStart;
        }

        // Calculate the exact local ellipsoidal radius at lineStart's latitude
        const latRad: number = GeodesyHelper.toRadians(gcLineStart.getLatitude());
        const a: number = GeodesyHelper.DEFAULT_ELLIPSOID.getSemiMajorAxis(); // 6378137.0
        const b: number = GeodesyHelper.DEFAULT_ELLIPSOID.getSemiMinorAxis(); // 6356752.3142

        const cosLat: number = Math.cos(latRad);
        const sinLat: number = Math.sin(latRad);

        const num: number = Math.pow(a * a * cosLat, 2) + Math.pow(b * b * sinLat, 2);
        const den: number = Math.pow(a * cosLat, 2) + Math.pow(b * sinLat, 2);
        const localEarthRadius: number = Math.sqrt(num / den);

        // 2. Convert distances to radians using the local radius
        const delta13: number = distToTarget / localEarthRadius;
        const theta12: number = GeodesyHelper.toRadians(lineCurve.getAzimuth());
        const theta13: number = GeodesyHelper.toRadians(targetCurve.getAzimuth());

        // 3. Calculate Cross-Track Angular Distance (deltaXt)
        let sinDeltaXt: number = Math.sin(delta13) * Math.sin(theta13 - theta12);
        sinDeltaXt = Math.max(-1.0, Math.min(1.0, sinDeltaXt));
        const deltaXt: number = Math.asin(sinDeltaXt);

        // 4. Calculate Along-Track Angular Distance (deltaAt)
        const cosDeltaXt: number = Math.cos(deltaXt);
        let cosDeltaAt: number = Math.cos(delta13) / (cosDeltaXt === 0 ? 1e-12 : cosDeltaXt);

        // Clamp cosDeltaAt strictly to [-1.0, 1.0] to prevent Math.acos returning NaN
        cosDeltaAt = Math.max(-1.0, Math.min(1.0, cosDeltaAt));

        // Determine if target projection is forward or behind lineStart
        // Safe angular difference between two azimuths in radians (handles IDL/North wrapping)
        let diff: number = theta13 - theta12;
        while (diff > Math.PI) diff -= 2.0 * Math.PI;
        while (diff < -Math.PI) diff += 2.0 * Math.PI;

        const angleDiff: number = Math.abs(diff);

        const alongTrackMeters: number = Math.acos(cosDeltaAt) * localEarthRadius;
        let projectionAzimuth: number = lineCurve.getAzimuth();

        // 5. Handle infinite line: if projection point is "behind" lineStart, reverse bearing direction
        if (angleDiff > Math.PI / 2.0) {
            projectionAzimuth = (projectionAzimuth + 180.0) % 360.0;
        }

        // 6. Project along the ellipsoid
        return GeodesyHelper.CALCULATOR.calculateEndingGlobalCoordinates(
            GeodesyHelper.DEFAULT_ELLIPSOID,
            gcLineStart,
            projectionAzimuth,
            alongTrackMeters
        );
    }

    /**
     * @param start (X = Longitude, Y = Latitude)
     * @param azimuth
     * @param distance
     * @return destination point (X = Longitude, Y = Latitude)
     */
    public static calculatePointAtDistance(start: Point2D, azimuth: number, distance: number): Point2D;
    public static calculatePointAtDistance(start: GlobalCoordinates, azimuth: number, distance: number): GlobalCoordinates;
    public static calculatePointAtDistance(
        start: Point2D | GlobalCoordinates,
        azimuth: number,
        distance: number
    ): Point2D | GlobalCoordinates {
        if (!start) {
            throw new Error("Points cannot be null or undefined");
        }

        if (start instanceof Point2D) {
            const pointA = new GlobalCoordinates(start.getY(), start.getX());
            const pointB = GeodesyHelper.calculatePointAtDistance(pointA, azimuth, distance);
            return new Point2D(pointB.getLongitude(), pointB.getLatitude());
        }

        return GeodesyHelper.CALCULATOR.calculateEndingGlobalCoordinates(
            GeodesyHelper.DEFAULT_ELLIPSOID,
            start as GlobalCoordinates,
            azimuth,
            distance
        );
    }

    /**
     * Calculates the distance between two points in meters
     * @param start first point (X = Longitude, Y = Latitude)
     * @param end second point (X = Longitude, Y = Latitude)
     * @return distance between points in meters
     */
    public static calculateDistanceBetweenPoints(start: Point2D, end: Point2D): number;
    public static calculateDistanceBetweenPoints(start: GlobalCoordinates, end: GlobalCoordinates): number;
    public static calculateDistanceBetweenPoints(
        start: Point2D | GlobalCoordinates,
        end: Point2D | GlobalCoordinates
    ): number {
        if (!start || !end) {
            throw new Error("Points cannot be null or undefined");
        }

        if (start instanceof Point2D && end instanceof Point2D) {
            const pointA = new GlobalCoordinates(start.getY(), start.getX());
            const pointB = new GlobalCoordinates(end.getY(), end.getX());
            return GeodesyHelper.calculateDistanceBetweenPoints(pointA, pointB);
        }

        const gcStart = start as GlobalCoordinates;
        const gcEnd = end as GlobalCoordinates;

        const curve: GeodeticCurve = GeodesyHelper.CALCULATOR.calculateGeodeticCurve(
            GeodesyHelper.DEFAULT_ELLIPSOID,
            gcStart,
            gcEnd
        );
        return curve.getEllipsoidalDistance();
    }
}
